import type { Catalog, Design, Equipment, Mission, Scenario } from './types'
import { available, featureReady, role, validate } from './catalog'
import { route, routes } from './routes'
import { resolve } from './orbits'
import { simulate } from './flight'

export function evaluate(
  c: Catalog,
  s: Scenario,
  input: Mission,
  design: Design,
  path = route(resolve(c.systems, s.systemId), input, s),
) {
  const mission = { ...input, ...path }
  const { vehicle, extraKg = 0 } = design
  const missing = mission.requires
    .filter((id) => !featureReady(c, s, id))
    .map((id) => c.features.find((f) => f.id === id)!.name)
  const hardware = new Set<string>()
  for (const stage of [...vehicle.stages, ...(vehicle.boosters ? [vehicle.boosters] : [])]) {
    for (const id of [stage.engine, stage.tank]) {
      const part = c.parts.find((p) => p.id === id)!
      if (!available(c, s, part)) hardware.add(part.name + ' · ' + part.unlock)
    }
  }
  let payloadKg = mission.cargoKg + extraKg,
    dataMb = 0,
    storageMb = 0,
    mbps = 0
  // Choose instruments before sizing the drive. A role names an interchangeable class.
  const entries = Object.entries(mission.equipment).sort(
    ([a], [b]) => Number(a === 'drive') - Number(b === 'drive'),
  )
  const manifest = entries.map(([key, n]) => {
    const options = c.parts
      .filter((p): p is Equipment => p.kind !== 'engine' && p.kind !== 'tank' && role(p) === key)
      .sort((a, b) => a.dryKg - b.dryKg)
    const fits = (p: Equipment) =>
      (p.kind !== 'drive' || p.capacityMb * n >= dataMb) &&
      (p.kind !== 'antenna' || p.rangeKm >= (mission.rangeKm ?? 0))
    const selected = design.equipment?.[key]
    const part =
      options.find((p) => p.id === selected) ??
      options.find((p) => fits(p) && available(c, s, p)) ??
      options.find(fits) ??
      options[0]
    if (!available(c, s, part)) hardware.add(part.name + ' · ' + part.unlock)
    if (!fits(part))
      hardware.add(part.name + ' · insufficient ' + (part.kind === 'drive' ? 'storage' : 'range'))
    payloadKg += n * part.dryKg
    if (part.kind === 'instrument') dataMb += part.dataMb * n
    if (part.kind === 'drive') storageMb += part.capacityMb * n
    if (part.kind === 'antenna') mbps += part.mbps * n
    return { key, n, part, options }
  })
  const flight = simulate(c, vehicle, payloadKg, false, path)
  // Walk the flight in ignition order. A leg may span multiple burns.
  let required = 0
  const legs = mission.legs.map((leg) => {
    const start = required
    required += leg.dv
    let cursor = 0
    const allocations = flight.burns.flatMap((b) => {
      const from = cursor
      cursor += b.dv
      const dv = Math.min(required, cursor) - Math.max(start, from)
      return dv > 0 ? [{ stage: b.index + 1, parallel: b.parallel, dv }] : []
    })
    return { ...leg, allocations, shortfall: Math.max(0, required - Math.max(flight.dv, start)) }
  })
  const vacuumDv = simulate(c, vehicle, payloadKg, true, path).dv
  const descent = mission.legs.at(-1)
  const last = flight.burns.at(-1)
  // On a small system the spacecraft can reach the destination before igniting its lander.
  // Discard surplus ascent/transfer propellant rather than crediting it to descent.
  const discardedDv =
    descent?.landingGravity && last ? Math.max(0, flight.dv - last.dv - (required - descent.dv)) : 0
  if (discardedDv > 0 && last && descent) {
    const leg = legs.at(-1)!
    leg.allocations = [{ stage: last.index + 1, parallel: last.parallel, dv: Math.min(last.dv, descent.dv) }]
    leg.shortfall = Math.max(0, descent.dv - last.dv)
  }
  const usableDv = flight.dv - discardedDv
  const margin = usableDv - required
  const issues = [...flight.issues]
  if (path.error) issues.push(path.error)
  if (margin < 0) issues.push(Math.ceil(-margin).toLocaleString('en-US') + ' m/s short')
  let landingTwr: number | undefined
  if (last && descent?.landingGravity) {
    // Require one uninterrupted terminal burn, after completing all earlier legs.
    const before = flight.dv - last.dv
    const spent = Math.max(0, required - descent.dv - before)
    if (last.parallel || last.index !== vehicle.stages.length - 1)
      issues.push('Final stage must be active before descent. Resize earlier stages.')
    else if (margin >= 0) {
      const mass = last.startKg * Math.exp((-spent / last.dv) * Math.log(last.startKg / last.endKg))
      landingTwr = last.thrustN / (mass * descent.landingGravity)
      if (landingTwr <= 1) issues.push('Insufficient landing thrust')
    }
  }
  const status = path.error
    ? 'Unavailable'
    : missing.length || hardware.size
      ? 'Locked'
      : issues.length
        ? 'Shortfall'
        : 'Feasible'
  return {
    mission,
    design,
    manifest,
    missing,
    hardware: [...hardware],
    payloadKg,
    dataMb,
    storageMb,
    downlinkSec: mbps ? (dataMb * 8) / mbps : 0,
    flight,
    legs,
    usableDv,
    discardedDv,
    vacuumDv,
    required,
    margin,
    issues,
    landingTwr,
    status,
  } as const
}
export type Report = ReturnType<typeof evaluate>
export function catalog(c: Catalog, s: Scenario, custom: Record<string, Design> = {}, paths = routes(c, s)) {
  return c.missions.map((m, i) => {
    if (Object.hasOwn(custom, m.id)) return evaluate(c, s, m, custom[m.id], paths[i])
    const options = m.vehicles.map((id) =>
      evaluate(c, s, m, { vehicle: c.vehicles.find((v) => v.id === id)! }, paths[i]),
    )
    return (
      options.find((o) => o.status === 'Feasible') ??
      options.filter((o) => o.status === 'Shortfall').sort((a, b) => b.margin - a.margin)[0] ??
      options[0]
    )
  })
}

// Public headless entry. Only JSON values cross the boundary.
export function plan(input: { data: Catalog; scenario: Scenario; designs?: Record<string, Design> }) {
  const { data, scenario, designs = {} } = input
  validate(data)
  for (const n of [scenario.startDay, scenario.windowDays])
    if (n !== undefined && (!Number.isFinite(n) || n < 0 || n > 1e6)) throw new Error('Invalid window')
  if (
    scenario.preview !== undefined &&
    (!Array.isArray(scenario.preview) ||
      scenario.preview.some((id) => !data.features.some((f) => f.id === id && f.source === 'planned')))
  )
    throw new Error('Invalid planned feature preview')
  validate({ ...data, research: { ...data.research, presets: [{ name: 'Input', levels: scenario.levels }] } })
  for (const [id, d] of Object.entries(designs)) {
    const m = data.missions.find((m) => m.id === id)
    if (!m || !Number.isFinite(d.extraKg ?? 0) || (d.extraKg ?? 0) > 10000000 || (d.extraKg ?? 0) < 0)
      throw new Error('Invalid design for ' + id)
    for (const [key, part] of Object.entries(d.equipment ?? {})) {
      if (!Object.hasOwn(m.equipment, key) || !data.parts.some((p) => role(p) === key && p.id === part))
        throw new Error('Invalid equipment for ' + id)
    }
    validate({ ...data, vehicles: [...data.vehicles.filter((v) => v.id !== d.vehicle.id), d.vehicle] })
  }
  return catalog(data, scenario, designs)
}
