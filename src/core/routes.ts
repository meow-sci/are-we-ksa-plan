import { DAY, descent, resolve, transfer, type Resolved, type Window } from './orbits'
import type { Catalog, Mission, Scenario } from './types'

type Leg = { name: string; dv: number; landingGravity?: number }
export type Route = {
  legs: Leg[]
  rangeKm: number
  window?: Window
  error?: string
  epoch: number
  gravity: number
  atm: number
  scale: number
}
export function route(sys: Resolved, m: Mission, s: Scenario): Route {
  const home = sys.home,
    target = sys.byId.get(m.targetId)
  const km = 1000 * sys.scale,
    orbit = home.radius + m.parkingKm * km
  const result: Route = {
    legs: [],
    epoch: sys.epoch,
    rangeKm: (orbit - home.radius) / 1000,
    gravity: home.gravity,
    atm: home.atm,
    scale: sys.scale,
  }
  const fail = (error: string) => ({ ...result, error })
  if (!target) return fail('No body ' + m.targetId + ' in ' + sys.id)
  if (home.atm > 1.1) return fail('Launch pressure exceeds supported engine ratings')
  const air = Math.min(home.atm, 1)
  if (m.profile === 'suborbital') {
    if (target !== home) return fail('Suborbital target must be the home body')
    const climb = Math.sqrt(2 * home.mu * (1 / home.radius - 1 / orbit))
    result.legs.push({ name: 'Suborbital ascent', dv: climb * (1.18 + 0.2 * air) })
    return result
  }
  const circular = Math.sqrt(home.mu / orbit)
  // Equatorial prograde launch. Approximate gravity, steering and atmospheric losses as fractions of orbital speed.
  const climb = descent(home.mu, home.radius, orbit)
  const launch = climb + (0.18 + 0.05 * air) * circular - home.spin
  if (launch <= 0) return fail('Rotation exceeds ascent requirement')
  result.legs.push({ name: 'Low ' + home.id + ' orbit', dv: launch })
  if (target === home) {
    if (m.profile !== 'orbit') return fail('Select a different destination for this profile')
    return result
  }
  if (target.e >= 1 || !target.parent) return fail('Only bound orbit destinations are supported')
  if (!target.mu && m.profile !== 'flyby') return fail('Destination mass required for capture')
  const dest = target.radius + m.targetKm * km
  const win = transfer(
    sys,
    target,
    orbit,
    dest,
    m.profile === 'flyby',
    (s.startDay ?? 0) * DAY,
    s.windowDays === undefined ? undefined : s.windowDays * DAY,
  )
  if (!win) return fail('No supported direct transfer in this window')
  result.window = win
  result.rangeKm = win.rangeKm
  result.legs.push({ name: target.id + ' transfer', dv: win.escape })
  if (m.profile !== 'flyby') result.legs.push({ name: 'Orbit insertion', dv: win.arrival })
  if (m.profile === 'land')
    result.legs.push({
      name: 'Powered descent',
      dv: 1.1 * descent(target.mu, target.radius, dest),
      landingGravity: target.gravity,
    })
  return result
}
export function routes(c: Catalog, s: Scenario) {
  const sys = resolve(c.systems, s.systemId)
  return c.missions.map((m) => route(sys, m, s))
}
