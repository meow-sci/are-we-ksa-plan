import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decode, keys, validate, type Files } from '../src/core/catalog'
import { DAY, TAU, geometry, resolve, norm, stateAt, lambert, period } from '../src/core/orbits'
import { route } from '../src/core/routes'
import { catalog } from '../src/core/plan'

const data = decode(
  Object.fromEntries(keys.map((k) => [k, readFileSync('data/' + k + '.yaml', 'utf8')])) as Files,
)
const sys = resolve(data.systems),
  sun = sys.byId.get('Sol')!,
  earth = sys.home
const mars = sys.byId.get('Mars')!,
  scenario = data.research.presets.at(-1)!
const m = data.missions.find((x) => x.id === 'mars-orbit')!
function near(x: number, y: number, eps = 1e-8) {
  assert.ok(Math.abs(x - y) < eps * Math.max(1, Math.abs(y)), x + ' vs ' + y)
}
test('Core Sol units and orbit epoch match the source elements', () => {
  assert.equal(sys.bodies.length, 55)
  assert.equal(sys.epoch, 2461009.5)
  assert.equal(earth.radius, 6371000)
  assert.equal(earth.a, 149539627.7103892 * 1000)
  assert.equal(earth.periTime, 3155415.2731954656)
  assert.equal(mars.periTime, 10049350.4347086144)
  near(sys.byId.get('Ceres')!.a, 2.769 * 149597870700)
  near(period(earth, sun) / DAY, 365.044, 1e-5)
  near(sys.byId.get('Luna')!.gravity, 1.62549, 1e-6)
})
test('eccentric orbit returns to periapsis, conserves energy and reaches apoapsis', () => {
  for (const b of [earth, mars, sys.byId.get('HalleysComet')!]) {
    const T = period(b, sun)
    near(norm(stateAt(b, sun, b.periTime).r), b.a * (1 - b.e))
    near(norm(stateAt(b, sun, b.periTime + T / 2).r), b.a * (1 + b.e))
    const { r, v } = stateAt(b, sun, b.periTime + T * 0.192)
    near(norm(v) ** 2 / 2 - sun.mu / norm(r), -sun.mu / (2 * b.a))
  }
})
test('Lambert returns circular velocity on both quarter and three-quarter arcs', () => {
  for (const sign of [1, -1]) {
    const a = lambert([1, 0, 0], [0, sign, 0], sign === 1 ? TAU / 4 : (3 * TAU) / 4, 1)!
    near(a.v1[0], 0)
    near(a.v1[1], 1)
    near(a.v2[0], -sign)
    near(a.v2[1], 0)
  }
})
test('independent RK4 propagation of the chosen Mars transfer reaches the moving planet', () => {
  const win = route(sys, m, scenario).window!
  const a = stateAt(earth, sun, win.departure),
    b = stateAt(mars, sun, win.departure + win.duration)
  const arc = lambert(a.r, b.r, win.duration, sun.mu)!
  const dt = win.duration / 2000
  let y = [...a.r, ...arc.v1]
  const f = (u: number[]) => [
    ...u.slice(3),
    ...u.slice(0, 3).map((x) => (-sun.mu * x) / Math.hypot(...u.slice(0, 3)) ** 3),
  ]
  const add = (v: number[], scale: number) => y.map((x, i) => x + scale * v[i])
  for (let i = 0; i < 2000; i++) {
    const k1 = f(y),
      k2 = f(add(k1, dt / 2)),
      k3 = f(add(k2, dt / 2)),
      k4 = f(add(k3, dt))
    y = add(
      k1.map((x, j) => x + 2 * k2[j] + 2 * k3[j] + k4[j]),
      dt / 6,
    )
  }
  const error = Math.hypot(...b.r.map((x, i) => x - y[i]))
  assert.ok(error < 1000, 'endpoint miss in meters ' + error)
  assert.ok(Math.hypot(...arc.v2.map((x, i) => x - y[3 + i])) < 0.001)
})
test('restricting the departure date changes the Mars mission verdict', () => {
  const optimal = catalog(data, scenario).find((x) => x.mission.id === m.id)!
  const fixed = catalog(data, { ...scenario, windowDays: 0 }).find((x) => x.mission.id === m.id)!
  assert.equal(optimal.status, 'Feasible')
  assert.equal(fixed.status, 'Shortfall')
  assert.ok(optimal.mission.window!.departure > 300 * DAY)
  assert.equal(fixed.mission.window!.departure, 0)
  assert.ok(optimal.required < fixed.required)
})
test('homothetic scaling preserves gravity and changes periods, ideal burns, range and staging', () => {
  const compact = resolve(data.systems, 'Compact')
  near(compact.home.gravity, earth.gravity)
  near(period(compact.home, compact.byId.get('Sol')!), period(earth, sun) * Math.sqrt(0.4))
  const luna = data.missions.find((x) => x.id === 'lunar-rover')!
  const original = route(sys, luna, scenario),
    scaled = route(compact, luna, scenario)
  near(scaled.rangeKm, original.rangeKm * 0.4)
  original.legs.forEach((leg, i) => near(scaled.legs[i].dv, leg.dv * Math.sqrt(0.4)))
  const r = catalog(data, { ...scenario, systemId: 'Compact' }).find((x) => x.mission.id === luna.id)!
  assert.ok(r.discardedDv > 0)
  assert.equal(r.status, 'Feasible')
  near(r.margin + r.required + r.discardedDv, r.flight.dv)
})
test('body resolution is per system, unknown targets and parent cycles are diagnosed', () => {
  const copy = structuredClone(data)
  const system = copy.systems[0]
  assert.ok('Bodies' in system)
  copy.systems.push({
    ...system,
    Id: 'Local',
    Bodies: system.Bodies.filter((b) => ['Sol', 'Earth'].includes(b.Id)),
  })
  validate(copy)
  assert.equal(
    catalog(copy, { ...scenario, systemId: 'Local' }).find((x) => x.mission.id === m.id)?.status,
    'Unavailable',
  )
  assert.throws(() => validate({ ...copy, missions: [{ ...m, targetId: 'Absent' }] }), /unknown target/)
  system.Bodies.find((b) => b.Id === 'Earth')!.ParentBody = { Ref: 'Luna' }
  assert.throws(() => validate(copy), /cyclic/)
})
test('projected transfer conics meet the target for satellite and solar routes', () => {
  for (const id of ['lunar-rover', 'mars-orbit', 'rings']) {
    const mission = data.missions.find((x) => x.id === id)!
    const w = route(sys, mission, scenario).window!
    const plot = geometry(sys, mission.targetId, w, mission.parkingKm)
    assert.ok(norm(plot.path.at(-1)!) > 0)
    assert.ok(Math.hypot(...plot.end.map((x, i) => x - plot.path.at(-1)![i])) < 1000)
  }
})
