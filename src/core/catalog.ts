import Ajv from 'ajv'
import { parse } from 'yaml'
import systems from '../../schemas/systems.schema.json'
import { resolve } from './orbits'
import features from '../../schemas/features.schema.json'
import parts from '../../schemas/parts.schema.json'
import missions from '../../schemas/missions.schema.json'
import research from '../../schemas/research.schema.json'
import vehicles from '../../schemas/vehicles.schema.json'
import type { Catalog, Part, Scenario, Stage } from './types'

export const schemas = { missions, parts, vehicles, features, research, systems }
export const keys = Object.keys(schemas) as (keyof Catalog)[]
export type Files = Record<keyof Catalog, string>
const ajv = new Ajv({ strict: false, ownProperties: true, allErrors: true })
const validators = keys.map((key) => ajv.compile(schemas[key]))
const own = (o: object, k: string) => Object.hasOwn(o, k)
export function role(p: Part) {
  return 'role' in p ? p.role : p.kind
}
export function unlocked(s: Scenario, unlock?: string) {
  if (!unlock) return true
  const [branch, tier] = unlock.split('.')
  return s.levels[branch] >= Number(tier)
}
export function featureReady(c: Catalog, s: Scenario, id: string) {
  const f = c.features.find((x) => x.id === id)
  return !!f && unlocked(s, f.unlock) && (f.source !== 'planned' || !!s.preview?.includes(id))
}
export function available(c: Catalog, s: Scenario, p: Part) {
  return unlocked(s, p.unlock) && (!p.feature || featureReady(c, s, p.feature))
}

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message)
}
function unique(list: string[], label: string) {
  const seen = new Set<string>()
  for (const id of list) {
    check(!seen.has(id), label + ': duplicate ' + id)
    seen.add(id)
  }
}
export function checkStage(c: Catalog, stage: Stage, label: string) {
  for (const kind of ['engine', 'tank'] as const)
    check(
      c.parts.some((p) => p.kind === kind && p.id === stage[kind]),
      label + ': unknown ' + kind + ' ' + stage[kind],
    )
}

export function validate(input: unknown): asserts input is Catalog {
  check(input && typeof input === 'object', 'Expected a catalog object')
  const c = input as Catalog
  keys.forEach((key, i) => {
    const valid = validators[i]
    if (!valid(c[key])) {
      const errors = valid.errors ?? []
      // Show errors for the selected part variant, not every other oneOf case.
      const variant =
        key === 'parts' && Array.isArray(c.parts)
          ? parts.items.oneOf.findIndex(
              (v) => v.properties.kind.const === c.parts[Number(errors[0]?.instancePath.split('/')[1])]?.kind,
            )
          : -1
      const problem =
        errors.find((e) => variant < 0 || e.schemaPath.includes('/oneOf/' + variant + '/')) ?? errors[0]
      throw new Error(
        key +
          '.yaml ' +
          problem.instancePath +
          ' ' +
          ajv.errorsText([problem], { dataVar: '' }).replace(problem.instancePath, '') +
          ('additionalProperty' in problem.params ? ' (' + problem.params.additionalProperty + ')' : ''),
      )
    }
  })
  unique(
    c.systems.map((x) => x.Id),
    'systems',
  )
  const bodySets = c.systems.map((x) => resolve(c.systems, x.Id).byId)
  const { branches, presets } = c.research
  unique(
    branches.map((b) => b.id),
    'research',
  )
  unique(
    presets.map((p) => p.name),
    'presets',
  )
  for (const preset of presets) {
    check(Object.keys(preset.levels).length === branches.length, preset.name + ': specify every branch')
    for (const b of branches)
      check(
        own(preset.levels, b.id) && preset.levels[b.id] <= b.costs.length,
        preset.name + ': invalid level for ' + b.id,
      )
  }
  for (const key of ['parts', 'vehicles', 'missions', 'features'] as const)
    unique(
      c[key].map((x) => x.id),
      key,
    )
  const hasFeature = (id: string) => c.features.some((f) => f.id === id)
  for (const item of [...c.parts, ...c.features]) {
    if (!item.unlock) continue
    const [branch, tier] = item.unlock.split('.')
    check(
      branches.some((b) => b.id === branch && b.costs.length >= Number(tier)),
      item.id + ': unknown unlock ' + item.unlock,
    )
  }
  for (const p of c.parts) {
    check(!p.feature || hasFeature(p.feature), p.id + ': unknown feature ' + p.feature)
    if ('role' in p)
      check(!['antenna', 'drive', 'tank', 'engine'].includes(p.role), p.id + ': reserved equipment role')
    if ('role' in p)
      check(
        !c.parts.some((x) => 'role' in x && x.role === p.role && x.kind !== p.kind),
        p.id + ': role must have a single equipment kind',
      )
    if (p.kind === 'engine')
      check(p.seaIsp <= p.vacuumIsp && p.dryKg > 0, p.id + ': check engine dry mass or sea-level Isp')
  }
  for (const v of c.vehicles) {
    for (const s of v.stages) checkStage(c, s, v.id)
    if (v.boosters) checkStage(c, v.boosters, v.id)
  }
  for (const m of c.missions) {
    for (const id of m.requires) check(hasFeature(id), m.id + ': unknown feature ' + id)
    for (const id of m.vehicles)
      check(
        c.vehicles.some((v) => v.id === id),
        m.id + ': unknown vehicle ' + id,
      )
    for (const r of Object.keys(m.equipment))
      check(
        c.parts.some((p) => p.kind !== 'tank' && p.kind !== 'engine' && role(p) === r),
        m.id + ': unknown role ' + r,
      )
    check(
      bodySets.some((b) => b.has(m.targetId)),
      m.id + ': unknown target ' + m.targetId,
    )
    if (c.parts.some((p) => p.kind === 'instrument' && own(m.equipment, p.role)))
      check(m.equipment.drive && m.equipment.antenna, m.id + ': science requires drive and antenna')
  }
}
export function decode(files: Files): Catalog {
  const c = Object.fromEntries(
    keys.map((k) => {
      try {
        return [k, parse(files[k], { maxAliasCount: 50 })]
      } catch (e) {
        throw new Error(k + '.yaml ' + String(e))
      }
    }),
  )
  validate(c)
  return c
}
