import { useState } from 'react'
import { CalendarDays, Globe2 } from 'lucide-react'
import { resolve, period, DAY, geometry, type Resolved } from '../core/orbits'
import type { Scenario, Catalog } from '../core/types'
import type { Report } from '../core/plan'
import { Button, Choice, Stepper, Find, Toggle } from './kit'

export function date(epoch: number, t: number) {
  const ms = ((epoch - 2440587.5) * DAY + t) * 1000
  return Math.abs(ms) <= 8.64e15
    ? new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
    : 'Day ' + (t / DAY).toFixed(2)
}
export function WindowPanel({ r, open }: { r: Report; open: () => void }) {
  const { window: w, epoch, rangeKm } = r.mission
  if (!w) return null
  return (
    <section className="panel window">
      <h2>
        <CalendarDays />
        Transfer window
        <Button className="push reset" onPress={open}>
          Edit dates
        </Button>
      </h2>
      <div className="stats">
        <div>
          <small>Departure</small>
          {date(epoch, w.departure)}
        </div>
        <div>
          <small>Arrival</small>
          {date(epoch, w.departure + w.duration)}
        </div>
        <div>
          <small>Flight time</small>
          {(w.duration / DAY).toFixed(2)} days
        </div>
        <div>
          <small>Phase angle</small>
          {w.phase.toFixed(2)}°
        </div>
      </div>
      <small>Estimated link distance at arrival · {Math.ceil(rangeKm).toLocaleString('en-US')} km</small>
    </section>
  )
}
export function Systems({
  c,
  scenario: s,
  change,
  report: r,
  edit,
  select,
}: {
  select: (id: string) => void
  c: Catalog
  scenario: Scenario
  change: (s: Scenario) => void
  report: Report
  edit: () => void
}) {
  const sys = resolve(c.systems, s.systemId)
  const [q, set] = useState('')
  const w = r.mission.window
  return (
    <div className="content">
      <section className="panel routeview">
        {w && <Chart sys={sys} r={r} />}
        <div className="window">
          <h2>
            <CalendarDays />
            Departure search
            <Choice label="Mission" options={c.missions} value={r.mission.id} onChange={select} />
          </h2>
          <p>
            Search from a day relative to {date(sys.epoch, 0)}. Planetary transfers minimize combined
            departure and capture burns over a sampled window. Satellites use a freely oriented parking orbit
            and depart on the selected day.
          </p>
          <div className="row timeinputs">
            <div>
              Start day
              <Stepper
                label="Start day"
                value={s.startDay ?? 0}
                min={0}
                max={1000000}
                set={(startDay) => change({ ...s, startDay })}
              />
            </div>
            {r.mission.targetId !== sys.home.id &&
              sys.byId.get(r.mission.targetId)?.parent !== sys.home.id && (
                <>
                  <Toggle
                    value={s.windowDays === undefined}
                    set={(auto) => change({ ...s, windowDays: auto ? undefined : 0 })}
                  >
                    Search one synodic period
                  </Toggle>
                  {s.windowDays !== undefined && (
                    <div>
                      Search days (0 fixes departure)
                      <Stepper
                        label="Search days"
                        value={s.windowDays}
                        min={0}
                        max={1000000}
                        set={(windowDays) => change({ ...s, windowDays })}
                      />
                    </div>
                  )}
                </>
              )}
          </div>
          <div className="stats">
            <div>
              <small>Departure</small>
              {date(sys.epoch, w?.departure ?? (s.startDay ?? 0) * DAY)}
            </div>
            <div>
              <small>Transfer</small>
              {w ? (w.duration / DAY).toFixed(2) + ' days' : 'Local'}
            </div>
            <div>
              <small>Required Δv</small>
              {r.mission.error ?? Math.round(r.required).toLocaleString('en-US') + ' m/s'}
            </div>
            <div>
              <small>Design</small>
              <span className={r.status}>{r.status}</span>
            </div>
          </div>
          {w && (
            <div className="stats">
              <div>
                <small>Arrival</small>
                {date(sys.epoch, w.departure + w.duration)}
              </div>
              <div>
                <small>Phase angle</small>
                {w.phase.toFixed(2)}°
              </div>
              <div>
                <small>Injection</small>
                {Math.round(w.escape)} m/s
              </div>
              <div>
                <small>Capture</small>
                {Math.round(w.arrival)} m/s
              </div>
            </div>
          )}
        </div>
      </section>
      <section className="panel">
        <h2>
          <Globe2 />
          {sys.id} · {sys.bodies.length} bodies
          <Button className="outline push" onPress={edit}>
            Edit YAML
          </Button>
        </h2>
        <p>
          Home body {sys.home.id} · {sys.scale}× distances ·{' '}
          {sys.scale ** 2 === 1 ? '1' : (sys.scale ** 2).toFixed(3)}× masses · {sys.home.gravity.toFixed(3)}{' '}
          m/s² surface gravity
        </p>
        <Find label="Search bodies" value={q} onChange={set} />
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  'Body ID',
                  'Parent',
                  'Radius (km)',
                  'Gravity (m/s²)',
                  'Semi-major axis (km)',
                  'Eccentricity',
                  'Inclination',
                  'Period (days)',
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sys.bodies
                .filter((b) => b.id.toLowerCase().includes(q.toLowerCase()))
                .map((b) => (
                  <tr key={b.id}>
                    <td>{b.id}</td>
                    <td>{b.parent ?? '—'}</td>
                    <td>{(b.radius / 1000).toLocaleString('en-US')}</td>
                    <td>{b.gravity ? b.gravity.toPrecision(5) : '—'}</td>
                    <td>{b.a ? (b.a / 1000).toLocaleString('en-US') : '—'}</td>
                    <td>{b.raw.Orbit ? b.e.toFixed(6) : '—'}</td>
                    <td>{b.raw.Orbit ? b.raw.Orbit.Inclination.Degrees.toFixed(4) + '°' : '—'}</td>
                    <td>
                      {b.parent && b.e < 1 ? (period(b, sys.byId.get(b.parent)!) / DAY).toFixed(3) : '—'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
function Chart({ sys, r }: { sys: Resolved; r: Report }) {
  const m = r.mission
  const { origin, destination, path, start, end } = geometry(sys, m.targetId, m.window!, m.parkingKm)
  const scale = 128 / Math.max(...[...origin, ...destination, ...path].map((v) => Math.hypot(v[0], v[1])))
  const coords = (p: number[]) => [p[0] * scale, -p[1] * scale]
  const points = (line: number[][]) => line.map(coords).join(' ')
  const marker = (p: number[], color: string) => (
    <circle cx={coords(p)[0]} cy={coords(p)[1]} r="5" stroke="#0a1019" strokeWidth="1.5" fill={color} />
  )
  return (
    <div className="map">
      <svg
        viewBox="-160 -147 320 294"
        role="img"
        aria-label={sys.home.id + ' to ' + m.targetId + ' transfer in the reference plane'}
      >
        <g fill="none" strokeWidth="1.4">
          <polyline points={points(origin)} stroke="#628dd6" />
          <polyline points={points(destination)} stroke="#8596b6" strokeDasharray="3 3" />
          <polyline points={points(path)} stroke="#61e1b1" strokeWidth="2" />
        </g>
        <circle r="4" fill={origin.length ? '#ffc672' : '#6cafff'} />
        {marker(path[0], '#8cbfff')}
        {marker(start, '#ffbc75')}
        {marker(end, '#61e1b1')}
      </svg>
      <div className="row">
        <small>● {sys.home.id}</small>
        <small>● {m.targetId} at launch</small>
        <small>● Arrival</small>
      </div>
    </div>
  )
}
