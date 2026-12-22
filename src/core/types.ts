export type Levels = Record<string, number>
export type Research = {
  branches: { id: string; name: string; costs: number[] }[]
  presets: { name: string; levels: Levels }[]
}
type RecordBase = { id: string; name: string }
export type Feature = RecordBase & {
  source: 'core' | 'mod' | 'planned'
  description: string
  unlock?: string
}
type PartBase = RecordBase & {
  unlock: string
  dryKg: number
  origin: 'core' | 'asset' | 'mod'
  feature?: string
}
export type Engine = PartBase & {
  kind: 'engine'
  mix: Record<string, number> // relative masses
  vacuumKn: number
  vacuumIsp: number
  seaIsp: number
}
export type Tank = PartBase & { kind: 'tank'; loadKg: Record<string, number> }
export type Equipment = PartBase &
  (
    | { kind: 'hardware'; role: string }
    | { kind: 'instrument'; role: string; dataMb: number }
    | { kind: 'drive'; capacityMb: number }
    | { kind: 'antenna'; rangeKm: number; mbps: number }
  )
export type Part = Engine | Tank | Equipment
export type Stage = { engine: string; engines: number; tank: string; tanks: number }
export type Vehicle = RecordBase & {
  stages: Stage[] // first to fire first
  boosters?: Stage & { count: number }
}
export type Mission = RecordBase & {
  targetId: string
  profile: 'suborbital' | 'orbit' | 'flyby' | 'land'
  parkingKm: number
  targetKm: number
  art: 'earth' | 'moon' | 'mars' | 'jupiter' | 'saturn'
  description: string
  reward: number
  requires: string[]
  cargoKg: number
  equipment: Record<string, number>
  vehicles: string[]
}
export type Catalog = {
  systems: import('./orbits').System[]
  research: Research
  features: Feature[]
  parts: Part[]
  vehicles: Vehicle[]
  missions: Mission[]
}
export type Scenario = {
  levels: Levels
  preview?: string[]
  systemId?: string
  startDay?: number
  windowDays?: number
}
export type Design = { vehicle: Vehicle; extraKg?: number; equipment?: Record<string, string> }
