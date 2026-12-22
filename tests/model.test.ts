import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { decode, keys, validate, type Files } from '../src/core/catalog'
import { catalog, plan, evaluate } from '../src/core/plan'
import { start, complete, research, tree } from '../src/core/progression'
import { simulate, G0 } from '../src/core/flight'

const files = Object.fromEntries(keys.map((k) => [k, readFileSync('data/' + k + '.yaml', 'utf8')])) as Files
const c = decode(files)
const [lunar, starter, science, all] = c.research.presets
const rover = c.missions.find((m) => m.id === 'lunar-rover')!
const dart = c.vehicles.find((v) => v.id === 'dart')!
const compass = c.vehicles.find((v) => v.id === 'compass')!
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b)

test('single-stage vacuum result, sea level thrust and burn time match hand inputs', () => {
  const { dv, launchKg, seconds } = simulate(c, dart, 150, true)
  close(launchKg, 38000)
  close(dv, G0 * 315 * Math.log(38000 / 3000))
  close(seconds, (35000 * 315 * G0) / 880000)
  const sea = simulate(c, dart, 150)
  close(sea.twr, (880000 * (282 / 315)) / (38000 * G0))
  assert.ok(sea.dv < dv && sea.dv > G0 * 282 * Math.log(38000 / 3000))
  assert.ok(simulate(c, dart, 1150).dv < sea.dv)
})
test('serial staging carries the wet upper stage and discards dry mass between burns', () => {
  const vehicle = { ...dart, stages: [...dart.stages, ...dart.stages] }
  const f = simulate(c, vehicle, 150, true)
  close(f.burns[0].startKg, 75850)
  close(f.burns[0].endKg, 40850)
  close(f.burns[1].startKg, 38000)
  close(f.dv, G0 * 315 * (Math.log(75850 / 40850) + Math.log(38000 / 3000)))
})
test('parallel engines combine thrust by mass flow, burn core fuel once, then drop both boosters', () => {
  const v = { ...dart, boosters: { count: 2, engine: 'sparrow', engines: 2, tank: 'ft7', tanks: 1 } }
  const { burns, launchKg } = simulate(c, v, 150, true)
  const sec = (7000 * G0 * 345) / 200000,
    flow = 880000 / (G0 * 315) + 400000 / (G0 * 345)
  close(burns[0].seconds, sec)
  close(launchKg, 38000 + 2 * 7780)
  close(burns[0].endKg, launchKg - flow * sec)
  close(burns[0].dv, (1280000 / flow) * Math.log(launchKg / (launchKg - flow * sec)))
  close(burns[1].startKg, burns[0].endKg - 1560)
  close(burns[1].endKg, 3000)
})
test('limiting oxidizer leaves unused kerosene aboard', () => {
  const copy = structuredClone(c)
  const tank = copy.parts.find((p) => p.id === 'ft35')!
  assert.ok(tank.kind === 'tank')
  tank.loadKg.oxygen = 12500
  const f = simulate(copy, dart, 150, true)
  close(f.burns[0].endKg, 8000)
  close(f.dv, G0 * 315 * Math.log(25500 / 8000))
})
test('incompatible propellant, early thrust failure and long boosters fail even with other working stages', () => {
  for (const vehicle of [
    { ...compass, stages: [...compass.stages, { ...dart.stages[0], tank: 'mono' }] },
    { ...dart, stages: [{ ...dart.stages[0], tanks: 10 }, ...compass.stages] },
    { ...dart, boosters: { ...dart.stages[0], tanks: 3, count: 2 } },
  ])
    assert.ok(simulate(c, vehicle, 100).issues.length)
})
test('default example includes equipment, phase allocations, link time and powered landing', () => {
  const r = evaluate(c, lunar, rover, { vehicle: compass })
  assert.equal(r.status, 'Feasible')
  assert.equal(r.payloadKg, 1131)
  assert.equal(r.dataMb, 256)
  assert.equal(r.storageMb, 512)
  close(r.downlinkSec, 512)
  assert.ok(r.landingTwr! > 1)
  for (const l of r.legs)
    close(
      l.allocations.reduce((a, b) => a + b.dv, 0),
      l.dv,
    )
  assert.equal(r.legs.at(-1)!.allocations[0].stage, 3)
  assert.equal(evaluate(c, lunar, rover, { vehicle: compass, extraKg: 1000 }).status, 'Shortfall')
  for (const equipment of [{ drive: 'disk' }, { antenna: 'whip' }] as Record<string, string>[])
    assert.equal(evaluate(c, lunar, rover, { vehicle: compass, equipment }).status, 'Locked')
  const higherGravity = {
    ...r.mission,
    legs: r.mission.legs.map((l, i) => (i === 3 ? { ...l, landingGravity: 15 } : l)),
  }
  assert.ok(
    evaluate(c, lunar, rover, { vehicle: compass }, higherGravity).issues.includes(
      'Insufficient landing thrust',
    ),
  )
})
test('a sample career can fund a path from first flight through the lunar rover', () => {
  let state = start(starter)
  assert.throws(() => complete(c, state, rover.id))
  assert.throws(() => research(c, state, 'engines'))
  state = complete(c, state, 'first-flight')
  assert.throws(() => complete(c, state, 'first-flight'))
  state = complete(c, state, 'low-orbit')
  state = research(c, state, 'electrics')
  state = complete(c, state, 'lunar-flyby')
  for (const branch of ['engines', 'tanks', 'science']) state = research(c, state, branch)
  state = complete(c, state, 'moon-orbit')
  for (const branch of ['structures', 'mobility']) state = research(c, state, branch)
  state = complete(c, state, rover.id)
  assert.equal(state.points, 165)
  assert.deepEqual(state.scenario.levels, lunar.levels)
  assert.equal(tree(c, state.scenario).find((b) => b.id === 'science')?.tiers[1].unlocked, true)
})
test('research, mod preview and core replacement are independent', () => {
  const mars = (data: typeof c, scenario: typeof all & { preview?: string[]; systemId?: string }) =>
    catalog(data, scenario).find((r) => r.mission.id === 'mars-rover')!
  assert.equal(mars(c, all).status, 'Locked')
  assert.equal(mars(c, { ...all, preview: ['sampling'] }).status, 'Shortfall')
  assert.equal(mars(c, { ...all, systemId: 'Compact', preview: ['sampling'] }).status, 'Feasible')
  assert.equal(mars(c, { ...science, preview: ['sampling'] }).status, 'Locked')
  const copy = structuredClone(c)
  copy.features.find((f) => f.id === 'sampling')!.source = 'core'
  assert.equal(mars(copy, all).status, 'Shortfall')
})
test('syntax, variant, ID and reference errors stop regeneration', () => {
  assert.throws(() => decode({ ...files, missions: '[' }), /missions.yaml/)
  assert.throws(
    () => decode({ ...files, parts: files.parts.replace('vacuumKn: 880', 'vacuumKn: slow') }),
    /vacuumKn/,
  )
  assert.throws(() => validate({ ...c, parts: [...c.parts, c.parts[0]] }), /duplicate/)
  assert.throws(
    () => decode({ ...files, missions: files.missions.replace('flight, comms', 'ghost, comms') }),
    /unknown feature/,
  )
  assert.throws(
    () => decode({ ...files, vehicles: files.vehicles.replace('tank: ft35', 'tank: ghost') }),
    /unknown tank/,
  )
  assert.throws(
    () => decode({ ...files, parts: files.parts.replace('engines.1', 'engines.9') }),
    /unknown unlock/,
  )
})
test('public JSON entry validates designs and scenarios and leaves inputs unchanged', () => {
  const input = { data: c, scenario: lunar, designs: { [rover.id]: { vehicle: dart } } }
  const before = JSON.stringify(input)
  assert.equal(plan(input).find((r) => r.mission.id === rover.id)?.status, 'Shortfall')
  assert.equal(JSON.stringify(input), before)
  assert.throws(() => plan({ ...input, scenario: { levels: {} } }))
  assert.throws(() => plan({ ...input, designs: { bad: { vehicle: dart } } }))
  assert.throws(() => plan({ ...input, designs: { [rover.id]: { vehicle: dart, extraKg: -10 } } }))
})
