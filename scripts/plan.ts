import { readFileSync } from 'node:fs'
import { keys, decode, type Files } from '../src/core/catalog'
import { plan } from '../src/core/plan'

const args = process.argv.slice(2)
if (args.includes('--stdin')) {
  console.log(JSON.stringify(plan(JSON.parse(readFileSync(0, 'utf8'))), null, 2))
} else {
  const data = decode(
    Object.fromEntries(keys.map((k) => [k, readFileSync('data/' + k + '.yaml', 'utf8')])) as Files,
  )
  const preset =
    data.research.presets.find((p) => p.name === args[0]) ?? (!args[0] && data.research.presets[0])
  if (!preset) throw new Error('Unknown preset: ' + args[0])
  const results = plan({ data, scenario: { levels: preset.levels, systemId: args[1] } })
  console.table(
    results.map((r) => ({
      mission: r.mission.name,
      status: r.status,
      rocket: r.design.vehicle.name,
      kg: r.flight.launchKg,
      twr: r.flight.twr.toFixed(2),
      dv: Math.round(r.usableDv),
      need: r.mission.error ? null : Math.round(r.required),
      margin: r.mission.error ? null : Math.round(r.margin),
      departDay: r.mission.window ? (r.mission.window.departure / 86400).toFixed(2) : null,
      blockers: [...r.missing, ...r.hardware, ...r.issues].join(', '),
    })),
  )
}
