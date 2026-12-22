import type { Catalog, Design, Scenario } from './types'
import { available } from './catalog'
import { catalog } from './plan'

export type Career = { scenario: Scenario; points: number; claimed: string[] }
export function start(scenario: Scenario): Career {
  return { scenario, points: 0, claimed: [] }
}
export function tree(c: Catalog, s: Scenario) {
  return c.research.branches.map((b) => ({
    ...b,
    tiers: b.costs.map((cost, i) => ({
      cost,
      level: i + 1,
      unlocked: s.levels[b.id] > i,
      parts: c.parts
        .filter((p) => p.unlock === b.id + '.' + (i + 1))
        .map((part) => ({ part, ready: available(c, s, part) })),
    })),
  }))
}
export function research(c: Catalog, state: Career, id: string): Career {
  const { scenario, points } = state
  const level = scenario.levels[id]
  const cost = c.research.branches.find((b) => b.id === id)?.costs[level]
  if (cost === undefined || cost > points) throw new Error('Research unavailable: ' + id)
  return {
    ...state,
    points: points - cost,
    scenario: { ...scenario, levels: { ...scenario.levels, [id]: level + 1 } },
  }
}
export function complete(
  c: Catalog,
  state: Career,
  id: string,
  designs: Record<string, Design> = {},
): Career {
  const r = catalog(c, state.scenario, designs).find((r) => r.mission.id === id)
  if (!r || r.status !== 'Feasible' || state.claimed.includes(id))
    throw new Error('Cannot claim mission: ' + id)
  return { ...state, points: state.points + r.mission.reward, claimed: [...state.claimed, id] }
}
