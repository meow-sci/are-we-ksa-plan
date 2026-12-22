import { Button, Choice, Expand, Popup, Toggle, Download } from './kit'
import { Systems } from './Systems'
import { routes } from '../core/routes'
import { Globe2 } from 'lucide-react'
import { useState, useEffect, useMemo } from 'react'
import {
  Orbit,
  Network,
  Blocks,
  FileCode2,
  SlidersHorizontal,
  FlaskConical,
  Check,
  LockKeyhole,
  X,
} from 'lucide-react'
import { complete, research, tree, start } from '../core/progression'
import { decode, featureReady, type Files } from '../core/catalog'
import type { Design, Levels } from '../core/types'
import { catalog } from '../core/plan'
import Planner from './Planner'
import Editor from './Editor'

const tabs = ['Mission planner', 'Part tree', 'Features', 'Data editor', 'Systems']
const icons = [Orbit, Network, Blocks, FileCode2, Globe2]
const storage = 'are-we-ksa:catalog:v1'
export default function App({ defaults }: { defaults: Files }) {
  const [files, setFiles] = useState(defaults)
  const [draft, setDraft] = useState(files)
  const [notice, setNotice] = useState('')
  const c = useMemo(() => decode(files), [files])
  const [page, setPage] = useState(0)
  const [modal, setModal] = useState(false)
  const [career, setCareer] = useState(() => start({ levels: c.research.presets[0].levels }))
  const { points, claimed, scenario } = career
  const { levels, preview = [] } = scenario
  const setPreview = (preview: string[]) => setCareer({ ...career, scenario: { ...scenario, preview } })
  const [custom, setCustom] = useState<Record<string, Design>>({})
  const [selected, select] = useState('lunar-rover')
  const [file, setFile] = useState<keyof Files>('missions')
  const paths = useMemo(
    () => routes(c, scenario),
    [c, scenario.systemId, scenario.startDay, scenario.windowDays],
  )
  const reports = catalog(c, scenario, custom, paths)
  const report = reports.find((r) => r.mission.id === selected) ?? reports[0]
  const preset = c.research.presets.find((p) => Object.keys(levels).every((k) => p.levels[k] === levels[k]))
  const reset = (next: Levels) => {
    setCareer(
      start({
        levels: next,
        systemId: scenario.systemId,
        startDay: scenario.startDay,
        windowDays: scenario.windowDays,
      }),
    )
    setCustom({})
  }
  function apply(next: Files, save = true) {
    const data = decode(next)
    setDraft(next)
    setFiles(next)
    const preserve = next !== defaults && save && data.systems.some((x) => x.Id === scenario.systemId)
    setCareer(
      start({
        levels: data.research.presets[0].levels,
        ...(preserve
          ? { systemId: scenario.systemId, startDay: scenario.startDay, windowDays: scenario.windowDays }
          : {}),
      }),
    )
    setCustom({})
    setNotice('')
    if (save)
      try {
        if (next === defaults) localStorage.removeItem(storage)
        else localStorage.setItem(storage, JSON.stringify(next))
      } catch {
        setNotice('Storage unavailable. Changes apply to this tab only.')
      }
  }
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storage)
      if (stored) apply(JSON.parse(stored), false)
    } catch {
      setNotice('Saved data unavailable or invalid. Using committed defaults.')
    }
  }, [])
  function setTier(branch: string, tier: number) {
    setCareer({ ...career, scenario: { ...scenario, levels: { ...levels, [branch]: tier } } })
  }
  const controls = (
    <>
      <Choice
        label="Solar system"
        value={scenario.systemId ?? c.systems[0].Id}
        options={c.systems.map((x) => ({ id: x.Id, name: x.DisplayName.Value }))}
        onChange={(systemId) => setCareer({ ...career, scenario: { ...scenario, systemId } })}
      />
      <Choice
        label="Scenario"
        value={preset?.name ?? 'custom-levels'}
        options={[
          ...c.research.presets.map((x) => ({ id: x.name, name: x.name })),
          ...(!preset ? [{ id: 'custom-levels', name: 'Custom', disabled: true }] : []),
        ]}
        onChange={(name) => reset(c.research.presets.find((p) => p.name === name)!.levels)}
      />
      <Button className="outline" onPress={() => setModal(true)}>
        <SlidersHorizontal size={16} />
        Research levels
      </Button>
    </>
  )
  return (
    <>
      <header>
        <div className="frame">
          <Button className="brand" onPress={() => setPage(0)}>
            <svg width="40" height="40" viewBox="0 0 44 44" aria-hidden="true">
              <circle cx="22" cy="22" r="16" fill="none" stroke="currentColor" strokeWidth="2" />
              <path fill="currentColor" d="M12 23l1-11 6 5q4-1 7 0l5-5 1 11q0 8-10 8t-10-8" />
              <path fill="#101923" d="M16 21l4 2-2 2zm12 0-4 2 2 2zM20 26h4l-2 2z" />
              <path fill="none" stroke="currentColor" strokeWidth="2" d="M7 22C-19 47 62 12 35 13" />
              <circle fill="currentColor" cx="35" cy="7" r="3" />
            </svg>
            Are We KSA?
          </Button>
          <nav>
            {tabs.map((t, i) => {
              const Icon = icons[i]
              return (
                <Button key={t} aria-current={page === i ? 'page' : undefined} onPress={() => setPage(i)}>
                  <Icon size={17} />
                  {t}
                </Button>
              )
            })}
          </nav>
          <Button
            className="balance"
            aria-label="Science points · spend on the part tree"
            onPress={() => setPage(1)}
          >
            <FlaskConical size={17} />
            {points} SP
          </Button>
        </div>
      </header>
      <main className="frame">
        <div className="pagehead">
          <h1>{tabs[page]}</h1>
          {page !== 3 && <div className="row controls">{controls}</div>}
        </div>
        {notice && <p className="warn">{notice}</p>}
        {preview.length > 0 && page !== 3 && (
          <p className="warn">Previewing planned features · {preview.join(', ')}</p>
        )}
        {page === 0 && (
          <Planner
            openSystem={() => setPage(4)}
            {...{ c, scenario, reports, report, select }}
            changed={Object.hasOwn(custom, report.mission.id)}
            update={(design) => {
              const copy = { ...custom }
              if (design) copy[report.mission.id] = design
              else delete copy[report.mission.id]
              setCustom(copy)
            }}
            claimed={claimed.includes(report.mission.id)}
            claim={() => {
              if (report.status === 'Feasible' && !claimed.includes(report.mission.id)) {
                setCareer(complete(c, career, report.mission.id, custom))
              }
            }}
          />
        )}
        {page === 1 && (
          <>
            <p>
              Spend science points from completed missions to research the next tier, or use Research levels
              to test any combination.
            </p>
            <div className="tree">
              {tree(c, scenario).map((b) => (
                <section key={b.id} className="panel">
                  <h2>
                    {b.name}
                    <span className="push mono">Tier {levels[b.id]}</span>
                  </h2>
                  <div className="tiers">
                    {b.tiers.map(({ cost, unlocked: ready, parts }, i) => {
                      return (
                        <div key={i} className={ready ? 'learned' : ''}>
                          <strong className="row">
                            {ready ? <Check size={16} /> : <LockKeyhole size={14} />}Tier {i + 1}
                          </strong>
                          {parts.map(({ part: p, ready: usable }) => (
                            <Expand
                              key={p.id}
                              heading={<span className={usable ? '' : 'muted'}>{p.name}</span>}
                            >
                              {Object.entries(p)
                                .filter(([k]) => !['name', 'unlock'].includes(k))
                                .map(([k, v]) => (
                                  <div className="spec" key={k}>
                                    {k} · {typeof v === 'object' ? JSON.stringify(v) : v}
                                  </div>
                                ))}
                            </Expand>
                          ))}
                          {!ready && (
                            <Button
                              className="outline"
                              isDisabled={levels[b.id] !== i || points < cost}
                              onPress={() => setCareer(research(c, career, b.id))}
                            >
                              Research · {cost} SP
                            </Button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </section>
              ))}
            </div>
          </>
        )}
        {page === 2 && (
          <>
            <p>
              Proposed gameplay stack. Core and mod features are assumed installed. Planned features require
              an explicit preview.
            </p>
            <div className="cards">
              {c.features.map((f) => (
                <section className="panel" key={f.id}>
                  <span className="eyebrow">
                    {f.source} · {f.unlock ?? 'always'}
                  </span>
                  <h2>
                    {f.name}
                    {featureReady(c, scenario, f.id) ? (
                      <Check className="ok" size={18} />
                    ) : (
                      <LockKeyhole size={16} />
                    )}
                  </h2>
                  <p>{f.description}</p>
                  <small>
                    {c.missions.filter((m) => m.requires.includes(f.id)).length} missions ·{' '}
                    {c.parts.filter((p) => p.feature === f.id).length} parts
                  </small>
                  {f.source === 'planned' && (
                    <Toggle
                      value={preview.includes(f.id)}
                      set={(checked) =>
                        setPreview(checked ? [...preview, f.id] : preview.filter((id) => id !== f.id))
                      }
                    >
                      Preview implementation
                    </Toggle>
                  )}
                </section>
              ))}
            </div>
          </>
        )}
        {page === 4 && (
          <Systems
            select={select}
            c={c}
            scenario={scenario}
            report={report}
            change={(scenario) => setCareer({ ...career, scenario })}
            edit={() => {
              setFile('systems')
              setPage(3)
            }}
          />
        )}
        {page === 3 && (
          <Editor
            initial={file}
            {...{ draft, setDraft, defaults, files }}
            apply={(next) => {
              apply(next)
              setPage(0)
            }}
          />
        )}
        {page !== 3 && (
          <div className="export">
            <Download
              file="scenario.json"
              content={JSON.stringify({ data: c, scenario, designs: custom }, null, 2)}
            >
              Export scenario JSON
            </Download>
          </div>
        )}
      </main>
      {modal && (
        <Popup label="Research levels" close={() => setModal(false)}>
          <div className="popup">
            <h2>
              Research levels
              <Button className="push" aria-label="Close" onPress={() => setModal(false)}>
                <X size={20} />
              </Button>
            </h2>
            <p>
              Test tiers freely without spending points. Tier 0 locks a branch. Selecting a preset resets
              rewards and designs.
            </p>
            {c.research.branches.map((b) => (
              <div className="row branch" key={b.id}>
                {b.name}
                <div className="seg push">
                  {[0, ...b.costs].map((_, i) => (
                    <Button
                      key={i}
                      aria-label={b.name + ' tier ' + i}
                      aria-pressed={levels[b.id] === i}
                      onPress={() => setTier(b.id, i)}
                    >
                      {i}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
            <div className="row">
              <b className="ok">
                {reports.filter((r) => r.status === 'Feasible').length} of {reports.length} feasible
              </b>
              <Button className="primary push" onPress={() => setModal(false)}>
                Done
              </Button>
            </div>
          </div>
        </Popup>
      )}
    </>
  )
}
