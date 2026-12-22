import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { XMLParser } from 'fast-xml-parser'
import { stringify } from 'yaml'
const dir = process.argv[2] ?? '../ksa-game-assemblies/current/Content/Core'
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  parseAttributeValue: true,
  processEntities: false,
})
function load(file: string) {
  return parser.parse(readFileSync(join(dir, file + '.xml'), 'utf8')).Assets
}
const system = load('SolSystem').System
const records = ['Astronomicals', 'SolSystemAstronomicals'].flatMap((file) =>
  Object.entries(load(file) as Record<string, import('../src/core/orbits').Body[]>).flatMap(([kind, list]) =>
    /Body$|Comet$|Asteroid$/.test(kind) ? [list].flat() : [],
  ),
)
const Bodies = system.Bodies.Body.map(({ Ref }: { Ref: string }) => {
  const matches = records.filter((b) => b.Id === Ref)
  if (matches.length !== 1) throw new Error('Expected one definition for ' + Ref)
  const { Id, ParentBody, Orbit, Rotation, MeanRadius, Mass, Atmosphere } = matches[0]
  const SeaLevelPressure = Atmosphere?.Physical?.SeaLevelPressure
  return {
    Id,
    ParentBody,
    Orbit,
    Rotation,
    MeanRadius,
    Mass,
    ...(SeaLevelPressure ? { Atmosphere: { Physical: { SeaLevelPressure } } } : {}),
  }
})
const HomeBody = system.Bodies.Body.find((b: { HomeBody: boolean }) => b.HomeBody).Ref
const sol = { Id: system.Id, DisplayName: system.DisplayName, HomeBody, epochJD: 2461009.5, Bodies }
const variant = { Id: 'Compact', DisplayName: { Value: 'Compact Sol' }, BasedOn: sol.Id, Scale: 0.4 }
const file = process.argv[3] ?? 'data/systems.yaml'
writeFileSync(
  file,
  '# Orbital and physical fields from Core Sol. Epoch from the JPL comments in Astronomicals.xml.\n' +
    stringify([sol, variant], { collectionStyle: 'block', lineWidth: 0 }).replace(
      /Seconds: "(-?\d+\.\d+)"/g,
      'Seconds: $1',
    ),
)
console.log('Extracted', Bodies.length, 'bodies to', file)
