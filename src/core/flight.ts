import type { Catalog, Stage, Vehicle } from './types'

export const G0 = 9.80665
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

// A group feeds only its own engines. Any excess reactant remains as inert mass.
function group(c: Catalog, stage: Stage, copies = 1) {
  const e = c.parts.find((p) => p.id === stage.engine)
  const t = c.parts.find((p) => p.id === stage.tank)
  if (e?.kind !== 'engine' || t?.kind !== 'tank') throw new Error('Unknown propulsion part')
  const engines = copies * stage.engines,
    tanks = copies * stage.tanks
  const scale = Math.min(...Object.entries(e.mix).map(([fuel, ratio]) => (t.loadKg[fuel] ?? 0) / ratio))
  const fuel = tanks * scale * sum(Object.values(e.mix))
  const wet = e.dryKg * engines + tanks * (t.dryKg + sum(Object.values(t.loadKg)))
  const flow = (e.vacuumKn * 1000 * engines) / (G0 * e.vacuumIsp)
  return { wet, fuel, flow, sea: e.seaIsp * G0, vac: e.vacuumIsp * G0, name: e.name + ' / ' + t.name }
}

export type Burn = {
  index: number
  parallel: boolean
  startKg: number
  endKg: number
  dv: number
  seconds: number
  twr: number
  thrustN: number
}

// Approximate Earth pressure fraction at a given elapsed time, not an altitude solver.
function pressure(seconds: number) {
  return seconds >= 100 ? 0 : Math.exp(-((seconds / 38) ** 2))
}
export function simulate(
  c: Catalog,
  vehicle: Vehicle,
  payloadKg: number,
  vacuum = false,
  environment = { gravity: G0, atm: 1, scale: 1 },
) {
  const stages = vehicle.stages.map((s) => group(c, s))
  const boosters = vehicle.boosters ? group(c, vehicle.boosters, vehicle.boosters.count) : undefined
  const launchKg = payloadKg + sum(stages.map((s) => s.wet)) + (boosters?.wet ?? 0)
  let mass = launchKg,
    time = 0
  const burns: Burn[] = [],
    issues: string[] = []
  function burn(index: number, groups: ReturnType<typeof group>[], seconds: number) {
    const flow = sum(groups.map((g) => g.flow))
    const thrust = (t: number) =>
      sum(
        groups.map(
          (g) =>
            g.flow *
            (g.vac -
              (g.vac - g.sea) *
                (vacuum ? 0 : Math.min(1, environment.atm) * pressure(t / Math.sqrt(environment.scale)))),
        ),
      )
    const thrustN = thrust(time),
      twr = thrustN / (mass * environment.gravity)
    const startKg = mass
    if (time < 100 * Math.sqrt(environment.scale) && twr <= 1)
      issues.push('Stage ' + (index + 1) + ' TWR ≤ 1 during early ascent')
    // Integrate changing Isp in one-second slices. Vacuum segments are exact.
    let dv = 0
    for (let remaining = seconds; remaining > 0;) {
      const dt = time < 100 * Math.sqrt(environment.scale) && !vacuum ? Math.min(1, remaining) : remaining
      const endKg = mass - flow * dt
      dv += (thrust(time + dt / 2) / flow) * Math.log(mass / endKg)
      mass = endKg
      remaining -= dt
      time += dt
    }
    burns.push({ index, parallel: groups.length > 1, startKg, endKg: mass, dv, seconds, twr, thrustN })
  }
  for (const [index, s] of stages.entries()) {
    if (!s.fuel) issues.push('Incompatible propellants · ' + s.name)
    let duration = s.fuel / s.flow
    if (index === 0 && boosters) {
      if (!boosters.fuel) issues.push('Incompatible booster · ' + boosters.name)
      const full = boosters.fuel / boosters.flow
      const overlap = Math.min(duration, full)
      if (full > duration + 1e-7)
        issues.push('Boosters outlast the core. Shorten their burn or add core fuel.')
      burn(index, [s, boosters], overlap)
      mass -= boosters.wet - overlap * boosters.flow
      duration -= overlap
    }
    if (duration > 0) burn(index, [s], duration)
    mass -= s.wet - s.fuel
  }
  const dv = sum(burns.map((b) => b.dv))
  return { launchKg, burns, dv, twr: burns[0]?.twr ?? 0, seconds: time, issues }
}
