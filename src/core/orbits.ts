// All dynamics use SI units, angles in radians, time from system epoch.
export const DAY = 86400,
  TAU = 2 * Math.PI,
  DEG = TAU / 360,
  G = 6.6743e-11
type Units = Record<string, number>
const distance = { Au: 149597870700, Km: 1000, M: 1 }
const mass = {
  Kg: 1,
  Tg: 1e9,
  Pg: 1e12,
  Eg: 1e15,
  Zg: 1e18,
  Yg: 1e21,
  Lunars: 7.349e22,
  Earths: 5.97219e24,
  Jupiters: 1.89819e27,
  Suns: 1.98841e30,
}
const time = { Seconds: 1, Minutes: 60, Hours: 3600, Days: DAY, Months: 30 * DAY, Years: 365 * DAY }
const units = (v: Units | undefined, map: Units) =>
  Object.entries(v ?? {}).reduce((s, [key, x]) => s + x * map[key], 0)
type Angle = { Degrees: number }
type Orbit = {
  SemiMajorAxis?: Units
  Periapsis?: Units
  Inclination: Angle
  Eccentricity: { Value: number }
  LongitudeOfAscendingNode: Angle
  ArgumentOfPeriapsis: Angle
  TimeAtPeriapsis?: Units
  DefinitionFrame?: 'Ecliptic' | 'Equatorial'
}
export type Body = {
  Id: string
  ParentBody?: { Ref: string }
  MeanRadius: Units
  Mass?: Units
  Orbit?: Orbit
  Rotation?: { SiderealPeriod?: Units; IsRetrograde?: { Value: boolean }; Tilt?: Angle; Azimuth?: Angle }
  Atmosphere?: { Physical: { SeaLevelPressure: Units } }
}
type Identity = { Id: string; DisplayName: { Value: string } }
export type System = Identity &
  ({ HomeBody: string; epochJD: number; Bodies: Body[] } | { BasedOn: string; Scale: number })

export function resolve(systems: System[], id = systems[0].Id) {
  const choice = systems.find((s) => s.Id === id)
  if (!choice) throw new Error('Unknown system ' + id)
  const scale = 'Scale' in choice ? choice.Scale : 1
  const base = 'BasedOn' in choice ? systems.find((s) => s.Id === choice.BasedOn) : choice
  if (!base || !('Bodies' in base)) throw new Error(id + ': expected a full base system')
  const bodies = base.Bodies.map((raw) => {
    const radius = units(raw.MeanRadius, distance) * scale
    const mu = G * units(raw.Mass, mass) * scale ** 2
    const o = raw.Orbit,
      e = o?.Eccentricity.Value ?? 0
    const a =
      scale * (o?.Periapsis ? units(o.Periapsis, distance) / (1 - e) : units(o?.SemiMajorAxis, distance))
    const spinPeriod = units(raw.Rotation?.SiderealPeriod, time) * Math.sqrt(scale)
    const spin = spinPeriod ? ((TAU * radius) / spinPeriod) * (raw.Rotation?.IsRetrograde?.Value ? -1 : 1) : 0
    const atm = units(raw.Atmosphere?.Physical.SeaLevelPressure, {
      Atm: 1,
      Bar: 100000 / 101325,
      Pa: 1 / 101325,
    })
    return {
      raw,
      id: raw.Id,
      parent: raw.ParentBody?.Ref,
      mu,
      radius,
      gravity: mu / radius ** 2,
      spin,
      atm,
      a,
      e,
      periTime: units(o?.TimeAtPeriapsis, time) * Math.sqrt(scale),
    }
  })
  const byId = new Map(bodies.map((b) => [b.id, b]))
  const home = byId.get(base.HomeBody)
  if (!home?.mu) throw new Error(id + ': HomeBody must have mass')
  if (byId.size !== bodies.length || bodies.filter((b) => !b.parent).length !== 1)
    throw new Error(id + ': use unique body IDs and a single root')
  for (const b of bodies) {
    if (
      !!b.parent !== !!b.raw.Orbit ||
      b.e === 1 ||
      (b.parent && (!Number.isFinite(b.a) || b.a * (1 - b.e) <= 0))
    )
      throw new Error('Invalid orbit for ' + b.id)
    const seen = new Set<string>()
    let cursor = b
    while (cursor.parent) {
      seen.add(cursor.id)
      const p = byId.get(cursor.parent)
      if (!p?.mu || seen.has(p.id)) throw new Error(b.id + ': invalid or cyclic parent ' + cursor.parent)
      cursor = p
    }
  }
  return { id, bodies, home, scale, epoch: base.epochJD, byId }
}
export type Resolved = ReturnType<typeof resolve>
export type World = Resolved['home']
type Vec = [number, number, number]
export const norm = (a: Vec) => Math.hypot(...a)
const mul = (v: Vec, n: number): Vec => [v[0] * n, v[1] * n, v[2] * n]
const sub = (u: Vec, v: Vec): Vec => [u[0] - v[0], u[1] - v[1], u[2] - v[2]]
const dot = (u: Vec, v: Vec) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2]
const crossZ = (u: Vec, v: Vec) => u[0] * v[1] - u[1] * v[0]
const rz = ([x, y, z]: Vec, t: number): Vec => [
  x * Math.cos(t) - y * Math.sin(t),
  x * Math.sin(t) + y * Math.cos(t),
  z,
]
const rx = ([x, y, z]: Vec, t: number): Vec => [
  x,
  y * Math.cos(t) - z * Math.sin(t),
  y * Math.sin(t) + z * Math.cos(t),
]
export const period = (b: World, p: World) => TAU * Math.sqrt(b.a ** 3 / p.mu)

// Solve Kepler's equation with a bracketed Newton step even for high eccentricity.
export function stateAt(b: World, p: World, t: number) {
  const o = b.raw.Orbit!
  if (!o || b.e >= 1) throw new Error('Expected a bound orbit for ' + b.id)
  const n = TAU / period(b, p),
    M = (((n * (t - b.periTime)) % TAU) + TAU) % TAU
  let E = M,
    lo = 0,
    hi = TAU
  for (let i = 0; i < 55; i++) {
    const f = E - b.e * Math.sin(E) - M
    if (Math.abs(f) < 1e-13) break
    if (f > 0) hi = E
    else lo = E
    const next = E - f / (1 - b.e * Math.cos(E))
    E = next > lo && next < hi ? next : (lo + hi) / 2
  }
  function rotate(v: Vec) {
    const local = rz(
      rx(rz(v, o.ArgumentOfPeriapsis.Degrees * DEG), o.Inclination.Degrees * DEG),
      o.LongitudeOfAscendingNode.Degrees * DEG,
    )
    if (o.DefinitionFrame === 'Ecliptic' || !p.raw.Rotation) return local
    const az = (p.raw.Rotation.Azimuth?.Degrees ?? 0) * DEG
    return rz(rx(rz(local, -az), (p.raw.Rotation.Tilt?.Degrees ?? 0) * DEG), az)
  }
  const q = Math.sqrt(1 - b.e ** 2),
    k = (n * b.a) / (1 - b.e * Math.cos(E))
  return {
    r: rotate([b.a * (Math.cos(E) - b.e), b.a * q * Math.sin(E), 0]),
    v: rotate([-k * Math.sin(E), k * q * Math.cos(E), 0]),
  }
}

// Zero-revolution prograde Lambert transfer, universal variable formulation.
export function lambert(r1: Vec, r2: Vec, dt: number, mu: number) {
  const a = norm(r1),
    b = norm(r2)
  const A = Math.sign(crossZ(r1, r2)) * Math.sqrt(Math.max(0, a * b + dot(r1, r2)))
  if (!A || dt <= 0) return
  let lo = -4 * TAU ** 2,
    hi = TAU ** 2,
    y = 0
  const target = dt * Math.sqrt(mu)
  for (let i = 0; i < 46; i++) {
    const z = (lo + hi) / 2,
      u = Math.sqrt(Math.abs(z))
    const C = u < 1e-4 ? 0.5 - z / 24 : (1 - (z > 0 ? Math.cos(u) : Math.cosh(u))) / z
    const S = u < 1e-4 ? 1 / 6 - z / 120 : (1 - (z > 0 ? Math.sin(u) : Math.sinh(u)) / u) / z
    y = a + b + (A * (z * S - 1)) / Math.sqrt(C)
    if (y <= 0) {
      lo = z
      continue
    }
    const f = (y / C) ** 1.5 * S + A * Math.sqrt(y) - target
    if (Math.abs(f) < target * 1e-10) break
    if (f < 0) lo = z
    else hi = z
    if (i === 45) return
  }
  if (y <= 0) return
  const g = A * Math.sqrt(y / mu)
  return { v1: mul(sub(r2, mul(r1, 1 - y / a)), 1 / g), v2: mul(sub(mul(r2, 1 - y / b), r1), 1 / g) }
}
export type Window = {
  departure: number
  duration: number
  phase: number
  escape: number
  arrival: number
  rangeKm: number
}
const speed = (mu: number, r: number, other: number) => Math.sqrt((2 * mu * other) / (r * (r + other)))
const patch = (mu: number, r: number, excess: number) =>
  Math.sqrt((2 * mu) / r + excess ** 2) - Math.sqrt(mu / r)

// Dates are seconds from the system epoch. A zero search span fixes the departure.
export function transfer(
  sys: Resolved,
  target: World,
  parking: number,
  dest: number,
  flyby: boolean,
  start: number,
  span?: number,
) {
  const h = sys.home
  if (target.parent === h.id) {
    // Free parking-plane orientation. Iterate flight time to hit the moon at apoapsis.
    let dt = 0
    for (let i = 0; i < 40; i++) {
      const r = norm(stateAt(target, h, start + dt).r)
      if (r <= parking) return
      const next = Math.PI * Math.sqrt(((parking + r) / 2) ** 3 / h.mu)
      if (Math.abs(next - dt) < 0.01) {
        const end = stateAt(target, h, start + next),
          radius = norm(end.r)
        const radial = dot(end.r, end.v) / radius
        const transverse = Math.sqrt(Math.max(0, norm(end.v) ** 2 - radial ** 2))
        const excess = Math.hypot(radial, transverse - speed(h.mu, radius, parking))
        const initial = stateAt(target, h, start).r
        return {
          departure: start,
          duration: next,
          phase: Math.acos(Math.max(-1, Math.min(1, -dot(initial, end.r) / norm(initial) / radius))) / DEG,
          escape: speed(h.mu, parking, radius) - Math.sqrt(h.mu / parking),
          arrival: flyby ? 0 : patch(target.mu, dest, excess),
          rangeKm: (radius + dest) / 1000,
        }
      }
      dt = next
    }
    return
  }
  if (!h.parent || h.parent !== target.parent || h.e >= 1) return
  const sun = sys.byId.get(h.parent)!
  const synodic = 1 / Math.abs(1 / period(h, sun) - 1 / period(target, sun))
  const limit = start + (span ?? Math.min(synodic, 3652.5 * DAY))
  const nominal = Math.PI * Math.sqrt(((h.a + target.a) / 2) ** 3 / sun.mu)
  let best: Window | undefined
  function tryDate(t: number, dt: number) {
    const a = stateAt(h, sun, t),
      b = stateAt(target, sun, t + dt)
    const arc = lambert(a.r, b.r, dt, sun.mu)
    if (!arc) return
    const escape = patch(h.mu, parking, norm(sub(arc.v1, a.v)))
    const arrival = flyby ? 0 : patch(target.mu, dest, norm(sub(arc.v2, b.v)))
    if (!Number.isFinite(escape + arrival) || (best && escape + arrival >= best.escape + best.arrival)) return
    // Reject an osculating transfer that intersects the central body.
    const angular2 = norm(a.r) ** 2 * norm(arc.v1) ** 2 - dot(a.r, arc.v1) ** 2
    const energy = norm(arc.v1) ** 2 / 2 - sun.mu / norm(a.r)
    if (
      angular2 / sun.mu / (1 + Math.sqrt(Math.max(0, 1 + (2 * energy * angular2) / sun.mu ** 2))) <=
      sun.radius
    )
      return
    const initial = stateAt(target, sun, t).r
    best = {
      departure: t,
      duration: dt,
      escape,
      arrival,
      phase: Math.atan2(crossZ(a.r, initial), a.r[0] * initial[0] + a.r[1] * initial[1]) / DEG,
      rangeKm: (norm(sub(stateAt(h, sun, t + dt).r, b.r)) + dest) / 1000,
    }
  }
  let step = (limit - start) / 48,
    interval = nominal * 0.075
  for (let i = 0; i <= (step ? 48 : 0); i++)
    for (let j = -7; j <= 7; j++) tryDate(start + i * step, nominal + j * interval)
  for (let k = 0; k < 4; k++) {
    const center: Window | undefined = best
    if (!center) break
    step /= 4
    interval /= 4
    for (let i = step ? -4 : 0; i <= (step ? 4 : 0); i++)
      for (let j = -4; j <= 4; j++) {
        const t = center.departure + i * step,
          dt = center.duration + j * interval
        if (t >= start && t <= limit && dt > 0) tryDate(t, dt)
      }
  }
  return best
}
export function descent(mu: number, surface: number, orbit: number) {
  return Math.sqrt(mu / orbit) - speed(mu, orbit, surface) + speed(mu, surface, orbit)
}

// Geometry for a view down the reference z axis. Sample the conic in true
// anomaly, keeping its actual plane, rather than interpolating the endpoints.
export function geometry(sys: Resolved, id: string, w: Window, parkingKm: number) {
  const target = sys.byId.get(id)!,
    h = sys.home,
    local = target.parent === h.id
  const p = sys.byId.get(target.parent!)!
  const start = stateAt(target, p, w.departure).r
  const end = stateAt(target, p, w.departure + w.duration)
  const unit = (v: Vec) => mul(v, 1 / norm(v))
  const tangent = (r: Vec, v: Vec) => unit(sub(v, mul(r, dot(v, r) / dot(r, r))))
  const orbit = (b: World) =>
    Array.from({ length: 181 }, (_, i) => stateAt(b, p, w.departure + (period(b, p) * i) / 180).r)
  let axis: Vec, side: Vec, angle: number, l: number, ex: number, ey: number
  if (local) {
    axis = mul(unit(end.r), -1)
    side = mul(tangent(end.r, end.v), -1)
    angle = Math.PI
    const r = h.radius + 1000 * sys.scale * parkingKm
    ex = (norm(end.r) - r) / (norm(end.r) + r)
    ey = 0
    l = r * (1 + ex)
  } else {
    const launch = stateAt(h, p, w.departure).r
    const v = lambert(launch, end.r, w.duration, p.mu)!.v1
    axis = unit(launch)
    side = tangent(launch, v)
    angle = (Math.atan2(dot(end.r, side), dot(end.r, axis)) + TAU) % TAU
    const angular = norm(launch) * dot(v, side)
    l = angular ** 2 / p.mu
    ex = l / norm(launch) - 1
    ey = (-dot(v, axis) * angular) / p.mu
  }
  const path = Array.from({ length: 121 }, (_, i) => {
    const a = (angle * i) / 120,
      c = Math.cos(a),
      s = Math.sin(a)
    return mul(sub(mul(axis, c), mul(side, -s)), l / (1 + ex * c + ey * s))
  })
  return { path, start, end: end.r, origin: local ? [] : orbit(h), destination: orbit(target) }
}
