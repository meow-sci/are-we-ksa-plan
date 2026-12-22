import { Button, Choice, Stepper, Find, Expand } from './kit'
import { WindowPanel } from './Systems'
import { useState, useRef, useEffect } from 'react'
import {
  CheckCircle2,
  CircleAlert,
  LockKeyhole,
  MapPin,
  FlaskConical,
  Box,
  ChartNoAxesColumn,
  ClipboardCheck,
  Rocket,
  RotateCcw,
  Trash2,
  Plus,
  ArrowDown,
  ArrowUp,
  Flag,
  Info,
} from 'lucide-react'
import type { Catalog, Scenario, Design, Stage } from '../core/types'
import type { Report } from '../core/plan'
import { available, featureReady } from '../core/catalog'
import { Planet, Scene } from './Space'

const num = (n: number) => Math.round(n).toLocaleString('en-US')
const palette = ['#58baa3', '#699dee', '#a58ce4', '#eeb367', '#e97c92']
const symbols = {
  Unavailable: CircleAlert,
  Feasible: CheckCircle2,
  Locked: LockKeyhole,
  Shortfall: CircleAlert,
}
type Props = {
  openSystem: () => void
  c: Catalog
  scenario: Scenario
  report: Report
  reports: Report[]
  select: (id: string) => void
  update: (design?: Design) => void
  changed: boolean
  claimed: boolean
  claim: () => void
}

export default function Planner(props: Props) {
  const { report: r, reports, select, c, scenario, claimed, claim } = props
  const { mission: m, flight: f, status, margin, required } = r
  const [query, search] = useState('')
  const [filter, setFilter] = useState('All')
  const visible = reports.filter(
    (x) =>
      (filter === 'All' || (x.status === 'Feasible') === (filter === 'Feasible')) &&
      (x.mission.name + ' ' + x.mission.targetId).toLowerCase().includes(query.trim().toLowerCase()),
  )
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = list.current
    const item = el?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (el && item && el.scrollWidth > el.clientWidth) el.scrollLeft = item.offsetLeft - el.offsetLeft
  }, [m.id, query, filter])
  const Symbol = symbols[status]
  const budget = Math.max(1, r.usableDv, required)
  const pass = status === 'Feasible'
  return (
    <div className="planner">
      <aside className="panel">
        <h2>
          Mission catalog<span className="count push">{reports.length}</span>
        </h2>
        <Find label="Search missions" value={query} onChange={search} />
        <div className="seg filters">
          {['All', 'Feasible', 'Blocked'].map((t) => (
            <Button key={t} aria-pressed={filter === t} onPress={() => setFilter(t)}>
              {t}
            </Button>
          ))}
        </div>
        <div className="list" ref={list}>
          {visible.map((x) => {
            const Icon = symbols[x.status]
            return (
              <Button
                key={x.mission.id}
                aria-pressed={m.id === x.mission.id}
                onPress={() => select(x.mission.id)}
              >
                <Planet world={x.mission.art} />
                <span>
                  {x.mission.name}
                  <small>
                    {x.mission.targetId} <i>·</i> {x.mission.reward} SP
                  </small>
                </span>
                <Icon className={'push ' + x.status} size={17} aria-label={x.status} />
              </Button>
            )
          })}
          {!visible.length && <p>No matching missions.</p>}
        </div>
      </aside>
      <div className="content" key={m.id}>
        <section className="hero">
          <Scene mission={m} />
          <div className="intro">
            <div className="row">
              <span className="eyebrow">Mission {String(reports.indexOf(r) + 1).padStart(2, '0')}</span>
              <span className={'badge ' + status}>
                <Symbol size={14} />
                {status}
              </span>
            </div>
            <h2>{m.name}</h2>
            <p>{m.description}</p>
            <div className="metadata">
              <span>
                <MapPin />
                {m.targetId}
              </span>
              <span>
                <FlaskConical />+{m.reward} SP
              </span>
              <span>
                <Box />
                {num(r.payloadKg)} kg payload
              </span>
            </div>
          </div>
        </section>
        {!pass && (
          <section className="blockers">
            <b>
              {status === 'Locked'
                ? 'Requirements missing'
                : status === 'Unavailable'
                  ? 'Route unavailable'
                  : 'Revise this rocket'}
            </b>
            <div>{[...r.missing, ...r.hardware, ...r.issues].join(' • ')}</div>
          </section>
        )}
        <div className="analysis">
          <section className="panel budget">
            <h2>
              <ChartNoAxesColumn />
              Delta-v budget
            </h2>
            <div className="row totals">
              <div>
                <small>Available</small>
                <strong>{num(r.usableDv)}</strong> m/s
              </div>
              <div>
                <small>Required</small>
                <strong>{m.error ? '—' : num(required)}</strong> m/s
              </div>
              <div className={margin >= 0 ? 'ok' : 'warn'}>
                <small>Margin</small>
                <strong>{m.error ? '—' : (margin >= 0 ? '+' : '') + num(margin)}</strong> m/s
              </div>
            </div>
            <div className="bar">
              {m.legs.map((l, i) => (
                <div
                  key={i}
                  style={{ width: (l.dv / budget) * 100 + '%', background: palette[i % palette.length] }}
                />
              ))}
              {margin < 0 && <div className="deficit" style={{ width: (-margin / budget) * 100 + '%' }} />}
            </div>
            {m.legs.map((l, i) => (
              <div key={i} className="leg row">
                <i style={{ background: palette[i % palette.length] }} />
                {l.name}
                <span className="push mono">{num(l.dv)} m/s</span>
              </div>
            ))}
            {!m.error && margin > 0 && (
              <div className="leg row">
                <i className="reserve" />
                Reserve<span className="push mono">{num(margin)} m/s</span>
              </div>
            )}
          </section>
          <section className="panel checks">
            <h2>
              <ClipboardCheck />
              Mission checks
            </h2>
            <Expand
              heading={
                <>
                  {' '}
                  <Indicator ok={!r.missing.length} />
                  Game features
                  <span className="push">
                    {m.requires.length - r.missing.length}/{m.requires.length}
                  </span>
                </>
              }
            >
              {m.requires.map((id) => (
                <div key={id} className="row">
                  <Indicator ok={featureReady(c, scenario, id)} />
                  {c.features.find((f) => f.id === id)?.name}
                </div>
              ))}
            </Expand>
            <Expand
              heading={
                <>
                  {' '}
                  <Indicator ok={!r.hardware.length} />
                  Required parts
                  <span className="push">{r.hardware.length ? r.hardware.length + ' issues' : 'Ready'}</span>
                </>
              }
            >
              {r.manifest.map(({ n, part, key }) => (
                <div key={key}>
                  {n} × {part.name}
                </div>
              ))}
              <p>Change the payload and propulsion parts in Rocket design.</p>
            </Expand>
            <Expand
              heading={
                <>
                  {' '}
                  <Indicator ok={!f.issues.some((i) => i.includes('TWR')) && f.twr > 1} />
                  Launch TWR<span className="push">{f.twr.toFixed(2)}</span>
                </>
              }
            >
              Sea-level thrust divided by home-world weight. Each early ascent burn must start above 1.
            </Expand>
            {m.legs.at(-1)?.landingGravity && (
              <Expand
                heading={
                  <>
                    {' '}
                    <Indicator ok={(r.landingTwr ?? 0) > 1} />
                    Landing TWR<span className="push">{r.landingTwr?.toFixed(2) ?? '—'}</span>
                  </>
                }
              >
                Thrust at the start of the final descent, evaluated at{' '}
                {m.legs.at(-1)?.landingGravity?.toFixed(3)} m/s².
              </Expand>
            )}
            {r.dataMb > 0 && (
              <Expand
                heading={
                  <>
                    {' '}
                    <Indicator
                      ok={
                        r.dataMb <= r.storageMb &&
                        r.manifest
                          .filter((x) => x.part.kind === 'antenna' || x.part.kind === 'drive')
                          .every(
                            (x) =>
                              available(c, scenario, x.part) &&
                              (x.part.kind !== 'antenna' || x.part.rangeKm >= (m.rangeKm ?? 0)),
                          )
                      }
                    />
                    Science data
                    <span className="push">
                      {r.dataMb}/{r.storageMb} MB
                    </span>
                  </>
                }
              >
                Estimated transmission time at full rate · {num(r.downlinkSec)} s over {num(m.rangeKm ?? 0)}{' '}
                km
              </Expand>
            )}
            <Expand
              heading={
                <>
                  {' '}
                  <Indicator ok={margin >= 0 && !r.issues.length} />
                  Flight plan<span className="push">{r.issues.length ? 'Review' : 'Ready'}</span>
                </>
              }
            >
              {r.issues.join(' · ') || 'All leg budgets fit the estimated burns.'}{' '}
              {r.discardedDv > 0 && (
                <p>Staging before descent discards {num(r.discardedDv)} m/s of excess transfer capacity.</p>
              )}{' '}
              Full burn time · {num(f.seconds)} s. Vacuum delta-v · {num(r.vacuumDv)} m/s.
              {r.legs.map((l, i) => (
                <p key={i}>
                  <b>{l.name}</b> ·{' '}
                  {l.allocations
                    .map(
                      (a) =>
                        'Stage ' + a.stage + (a.parallel ? ' + boosters' : '') + ' (' + num(a.dv) + ' m/s)',
                    )
                    .join(', ')}
                  {l.shortfall > 0 ? ' · ' + num(l.shortfall) + ' m/s short' : ''}
                </p>
              ))}
            </Expand>
          </section>
        </div>
        <WindowPanel r={r} open={props.openSystem} />
        <Builder {...props} />
        <div className="row finish">
          <span>Simulate completion once per scenario to earn science.</span>
          <Button className="primary push" isDisabled={!pass || claimed} onPress={claim}>
            <Flag size={15} />
            {claimed ? 'Reward claimed' : 'Complete mission · +' + m.reward + ' SP'}
          </Button>
        </div>
        <p className="note">
          <Info size={16} />
          Scenario assumes all listed mods are installed. Planning estimate using sample part ratings, a
          simplified pressure curve and Keplerian transfer estimates. Assumes no crossfeed. A failed design
          leaves other builds open.
        </p>
      </div>
    </div>
  )
}
function Indicator({ ok }: { ok: boolean }) {
  return ok ? <CheckCircle2 size={16} className="ok" /> : <CircleAlert size={16} className="warn" />
}
function Builder({ c, scenario, report: r, update, changed }: Props) {
  const { design: d, flight: f } = r
  const v = d.vehicle
  const stages = v.stages
  const change = (patch: Partial<typeof v>) => update({ ...d, vehicle: { ...v, ...patch } })
  const replace = (i: number, stage: Stage) => change({ stages: stages.map((s, j) => (j === i ? stage : s)) })
  function move(i: number, j: number) {
    const copy = stages.slice()
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
    change({ stages: copy })
  }
  function fields(s: Stage, set: (s: Stage) => void) {
    return (
      <div className="fields">
        {(['engine', 'tank'] as const).map((kind) => {
          const count = kind === 'engine' ? 'engines' : 'tanks'
          const part = c.parts.find((p) => p.id === s[kind])!
          return (
            <div key={kind}>
              <div>
                {kind === 'engine' ? 'Engines' : 'Tanks'}
                <Choice
                  label={kind}
                  value={s[kind]}
                  onChange={(id) => set({ ...s, [kind]: id })}
                  options={c.parts
                    .filter((p) => p.kind === kind)
                    .map((p) => ({
                      id: p.id,
                      name: p.name + (available(c, scenario, p) ? '' : ' · ' + p.unlock),
                      disabled: !available(c, scenario, p),
                    }))}
                />
              </div>
              <Stepper value={s[count]} label={kind + ' count'} set={(n) => set({ ...s, [count]: n })} />
              <small>
                {part.kind === 'engine'
                  ? part.vacuumKn + ' kN · ' + part.seaIsp + '/' + part.vacuumIsp + ' s Isp'
                  : part.kind === 'tank'
                    ? Object.entries(part.loadKg)
                        .map(([k, m]) => num(m) + ' kg ' + k)
                        .join(' + ')
                    : ''}
              </small>
            </div>
          )
        })}
      </div>
    )
  }
  return (
    <section className="panel builder">
      <h2>
        <Rocket />
        Rocket design
        <Button className="push reset" isDisabled={!changed} onPress={() => update()}>
          <RotateCcw size={14} />
          Reset
        </Button>
      </h2>
      <div className="rocketline row">
        Vehicle
        <Choice
          label="Vehicle"
          value={v.id}
          options={c.vehicles}
          onChange={(id) => update({ ...d, vehicle: c.vehicles.find((x) => x.id === id)! })}
        />
        <span>{stages.length} stages</span>
        <span>{v.boosters?.count ?? 0} boosters</span>
        <span className="push">
          Launch mass <b>{(f.launchKg / 1000).toFixed(2)} t</b>
        </span>
      </div>
      <Expand
        heading={
          <>
            {' '}
            <Box size={17} />
            Payload & equipment<span className="push mono">{num(r.payloadKg)} kg</span>
          </>
        }
      >
        <div className="row cargo">
          Base cargo · {r.mission.cargoKg} kg
          <div className="push row">
            Additional kg{' '}
            <Stepper
              label="Additional kg"
              min={0}
              max={10000000}
              value={d.extraKg ?? 0}
              set={(extraKg) => update({ ...d, extraKg })}
            />
          </div>
        </div>
        {r.manifest.map(({ key, n, part, options }) => (
          <div className="manifest row" key={key}>
            {n} × {key}
            <Choice
              label={key}
              value={part.id}
              onChange={(id) => update({ ...d, equipment: { ...d.equipment, [key]: id } })}
              options={options.map((p) => ({ ...p, disabled: !available(c, scenario, p) }))}
            />
            <span className="push">{num(n * part.dryKg)} kg</span>
          </div>
        ))}
      </Expand>
      <Expand
        heading={
          <>
            {' '}
            <Rocket size={17} />
            Strap-on boosters
            <span className="push mono">
              {v.boosters?.count ?? 0} ×{' '}
              {v.boosters ? c.parts.find((p) => p.id === v.boosters?.engine)?.name : 'off'}
            </span>
          </>
        }
      >
        <div className="row cargo">
          Booster count
          <Stepper
            label="Booster count"
            value={v.boosters?.count ?? 0}
            min={0}
            set={(count) => change({ boosters: count ? { ...(v.boosters ?? stages[0]), count } : undefined })}
          />
        </div>
        {v.boosters && fields(v.boosters, (s) => change({ boosters: { ...s, count: v.boosters!.count } }))}
        <p>Counts per booster. All ignite with stage 1 and separate together at burnout.</p>
      </Expand>
      {stages.map((s, i) => {
        const burns = f.burns.filter((b) => b.index === i)
        return (
          <Expand
            key={i}
            heading={
              <>
                {' '}
                <span className="stage">{i + 1}</span>Stage {i + 1}
                <span className="muted">
                  {s.engines} × {c.parts.find((p) => p.id === s.engine)?.name} · {s.tanks} ×{' '}
                  {c.parts.find((p) => p.id === s.tank)?.name}
                </span>
                <span className="push mono">{num(burns.reduce((a, b) => a + b.dv, 0))} m/s</span>
              </>
            }
          >
            {fields(s, (x) => replace(i, x))}
            {burns.map((b, j) => (
              <div key={j} className="burn">
                {b.parallel ? 'With boosters' : 'Core only'} · {num(b.startKg)} → {num(b.endKg)} kg ·{' '}
                {b.seconds.toFixed(1)} s · {num(b.dv)} m/s · TWR {b.twr.toFixed(2)} (home)
              </div>
            ))}
            <div className="row actions">
              <Button isDisabled={i === 0} onPress={() => move(i, i - 1)}>
                <ArrowUp size={14} />
                Earlier
              </Button>
              <Button isDisabled={i === stages.length - 1} onPress={() => move(i, i + 1)}>
                <ArrowDown size={14} />
                Later
              </Button>
              <Button
                className="push"
                isDisabled={stages.length === 1}
                onPress={() => change({ stages: stages.filter((_, j) => j !== i) })}
              >
                <Trash2 size={14} />
                Remove
              </Button>
            </div>
          </Expand>
        )
      })}
      <div className="row buildresult">
        <span className={r.status}>{r.status}</span>
        <span>Δv {num(r.usableDv)} m/s</span>
        {!r.mission.error && (
          <span>
            Margin {r.margin >= 0 ? '+' : ''}
            {num(r.margin)} m/s
          </span>
        )}
        <span>TWR {f.twr.toFixed(2)}</span>
      </div>
      <Button
        className="add"
        isDisabled={stages.length >= 10}
        onPress={() => change({ stages: [...stages, stages.at(-1)!] })}
      >
        <Plus size={16} />
        Add stage
      </Button>
    </section>
  )
}
