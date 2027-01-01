import { useState, type CSSProperties } from 'react';
import { clock } from './Workout';
import { describeLog, isFull, repsLabel } from './amrap';
import { Backup } from './Backup';
import { Chevron, shortDate } from './bits';
import { month, progress, toneOf, type Progress } from './calendar';
import type { Backup as Copy, LastCopy } from './copies';
import { DAYS, LIBRARY, TONES } from './library';
import { circuitsDone, combine, type WorkoutLog } from './plan';

interface Props { now: Date; logs: WorkoutLog[]; copy: LastCopy | null; onBackUp: () => Promise<boolean>; onRestore: (b: Copy) => boolean }

export function History({ now, logs, copy, onBackUp, onRestore }: Props) {
  const shown = combine(logs);
  return (
    <main className="screen">
      <h1>History</h1>
      <Calendar now={now} logs={shown} />
      <Stronger logs={shown} />
      <Circuits logs={logs} />
      <Backup logs={logs} copy={copy} onBackUp={onBackUp} onRestore={onRestore} />
    </main>
  );
}

const Arrow = ({ back, ...p }: { back?: boolean; 'aria-label': string; disabled: boolean; onClick: () => void }) =>
  <button className="icon" {...p}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={back ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6'} /></svg></button>;

function Calendar({ now, logs }: { now: Date; logs: WorkoutLog[] }) {
  const [at, setAt] = useState({ y: now.getFullYear(), m: now.getMonth() }), [yearOpen, setYearOpen] = useState(false), [picked, setPicked] = useState<number | null>(null);
  const first = new Date(logs[0]?.finishedAt ?? now), index = at.y * 12 + at.m;
  const from = first.getFullYear() * 12 + first.getMonth(), to = now.getFullYear() * 12 + now.getMonth();
  const go = (i: number) => { setAt({ y: Math.floor(i / 12), m: i % 12 }); setPicked(null); };
  const turn = (by: number) => (yearOpen ? go(Math.min(to, Math.max(from, index + 12 * by))) : go(index + by));
  const data = month(at.y, at.m, logs, now);
  // Opens on the latest workout of the month, until another day is tapped.
  const day = data.cells.find((c) => c.date === (picked ?? data.cells.filter((x) => x.logs.length).at(-1)?.date));
  return (
    <section className="card tight">
      <div className="row months">
        <div className="row">
          <Arrow back aria-label={yearOpen ? 'Year before' : 'Month before'} disabled={yearOpen ? at.y <= first.getFullYear() : index <= from} onClick={() => turn(-1)} />
          <h2>{yearOpen ? at.y : new Date(at.y, at.m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
          <Arrow aria-label={yearOpen ? 'Year after' : 'Month after'} disabled={yearOpen ? at.y >= now.getFullYear() : index >= to} onClick={() => turn(1)} />
        </div>
        <button className="icon" aria-label="Whole year" aria-expanded={yearOpen} onClick={() => setYearOpen(!yearOpen)}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z" /></svg>
        </button>
      </div>
      {yearOpen ? <>
        <div className="year">{Array.from({ length: 12 }, (_, m) => {
          const d = month(at.y, m, logs, now), i = at.y * 12 + m, n = d.cells.reduce((a, c) => a + c.logs.length, 0), name = new Date(at.y, m, 1);
          return <button key={m} disabled={i < from || i > to} aria-current={i === to ? 'date' : undefined} aria-label={`${name.toLocaleDateString('en-US', { month: 'long' })}, ${n} workout${n === 1 ? '' : 's'}`} onClick={() => { go(i); setYearOpen(false); }}>
            <span>{name.toLocaleDateString('en-US', { month: 'short' })}</span>
            <span className="mini">{Array.from({ length: d.blanks }, (_, k) => <i key={'b' + k} className="none" />)}{d.cells.map((c) => <i key={c.date} className={c.tone && 'on'} style={{ background: c.tone }} />)}</span>
          </button>;
        })}</div>
        <p className="quiet small mid">Tap a month to open it</p>
      </> : <>
        <div className="cal">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="quiet small" aria-hidden="true">{d}</span>)}
          {Array.from({ length: data.blanks }, (_, k) => <span key={'b' + k} />)}
          {data.cells.map((c) => (
            <button key={c.date} disabled={c.later} className={[c.today && 'now', c.tone && 'on', c.missed && 'miss'].filter(Boolean).join(' ')} style={{ '--tone': c.tone } as CSSProperties} aria-pressed={c === day} onClick={() => setPicked(c.date)}
              aria-label={`${new Date(at.y, at.m, c.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}${c.logs.map((l) => `, ${DAYS[l.key].title}`).join('')}${c.missed ? `, missed ${DAYS[c.missed].title}` : ''}`}><b>{c.date}</b></button>
          ))}
        </div>
        <p className="legend quiet small"><span><span className="trio">{(['mon', 'wed', 'fri'] as const).map((k) => <i key={k} className="dot" style={{ background: toneOf(k) }} />)}</span>Workout</span><span><i className="dot hollow" />Missed</span></p>
        <p className="rule">{data.planned || data.extra ? <>
          {data.planned > 0 && <><b>{data.done} of {data.planned}</b> planned workout{data.planned === 1 ? '' : 's'} done</>}{data.planned > 0 && data.extra > 0 && ', plus '}
          {data.extra > 0 && <><b>{data.extra}</b> {data.circuits === data.extra ? DAYS.circuit.title : 'extra workout'}{data.extra === 1 ? '' : 's'}</>}
        </> : logs.length ? 'Nothing logged this month.' : 'Your workouts will show up here.'}</p>
        {day && <Day key={`${index}-${day.date}`} title={new Date(at.y, at.m, day.date).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })} logs={day.logs} missed={day.missed && DAYS[day.missed].title} />}
      </>}
    </section>
  );
}

const FELT = { easy: 'Felt too easy', right: 'Felt about right', hard: 'Felt too hard' };
const minutes = (l: WorkoutLog) => `${Math.max(1, Math.round((l.finishedAt - l.startedAt) / 60_000))} min`;

function Day({ title, logs, missed }: { title: string; logs: WorkoutLog[]; missed?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="rule">
      <p className="quiet small">{title}</p>
      {!logs.length && <p className="only">{missed ? `${missed}, missed` : 'No workout'}</p>}
      <ul className="list">{logs.map((l) => { const on = open === l.finishedAt; return <li key={l.finishedAt}>
        <button aria-expanded={on} onClick={() => setOpen(on ? null : l.finishedAt)}><i className="dot" style={{ background: toneOf(l.key) }} /><span>{DAYS[l.key].title}</span><span className="quiet">{[circuitsDone(l), minutes(l)].filter(Boolean).join(', ')}</span><Chevron size={14} /></button>
        {on && <div className="detail quiet">
          {l.key === 'circuit' ? <p className="row"><span>{l.amrap ? `${l.amrap.minutes}-minute clock` : 'No clock'}</span><span>{describeLog(l)}</span></p>
            : l.sets.filter((s) => s.move in LIBRARY).map((s) => <p key={s.move} className="row"><span>{LIBRARY[s.move].name}</span><span>{s.reps.join(', ')} {LIBRARY[s.move].seconds ? 'sec' : 'reps'}</span></p>)}
          {l.feel && <p>{FELT[l.feel]}</p>}
        </div>}
      </li>; })}</ul>
    </div>
  );
}

const FEW = 5;
function Stronger({ logs }: { logs: WorkoutLog[] }) {
  const all = progress(logs), [open, setOpen] = useState<string | null>(null), [more, setMore] = useState(false);
  return (
    <section className="card tight">
      <div className="row"><h2>Getting stronger</h2>{all.length > 0 && <span className="quiet small">first time → now</span>}</div>
      {!all.length && <p className="quiet">Shows up once you've done an exercise twice.</p>}
      {all.length > 0 && <ul className="list">{(more ? all : all.slice(0, FEW)).map((p) => { const e = LIBRARY[p.move], on = open === p.move; return <li key={p.move}>
        <button aria-expanded={on} onClick={() => setOpen(on ? null : p.move)}><i className="dot" style={{ background: TONES[e.muscle].tone }} /><span>{e.name}</span><span className="quiet">{p.points[0].best} → {p.points.at(-1)!.best} {e.seconds ? 'sec' : 'reps'}</span><Chevron size={14} /></button>
        {on && <Chart p={p} />}
      </li>; })}</ul>}
      {all.length > FEW && <button className="text small" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show all ${all.length}`}</button>}
    </section>
  );
}

function Chart({ p: { move, points } }: { p: Progress }) {
  const e = LIBRARY[move], tone = TONES[e.muscle].tone, v = points.map((x) => x.best), lo = Math.min(...v), hi = Math.max(...v);
  const gap = Math.max(e.seconds ? 5 : 2, Math.ceil((hi - lo) / 3)), base = Math.max(0, Math.floor((lo - 1) / gap) * gap), ticks: number[] = [];
  for (let t = base; t <= Math.max(hi, base + gap); t += gap) ticks.push(t);
  const top = Math.max(hi, ticks.at(-1)!), a = points[0].at, b = points.at(-1)!.at;
  const X = (t: number) => 26 + (b > a ? (t - a) / (b - a) : 1) * 252, Y = (n: number) => 100 - ((n - base) / (top - base)) * 84;
  const last = points.at(-1)!, sameDay = shortDate(a) === shortDate(b);
  return (
    <div className="chart">
      <svg viewBox="0 0 322 128" role="img" aria-label={`${e.name}, best set: ${points.map((x) => `${x.best} on ${shortDate(x.at)}`).join(', ')}`}>
        {ticks.map((t) => <g key={t}><path d={`M26 ${Y(t)}H286`} stroke="var(--line)" /><text x="0" y={Y(t) + 4}>{t}</text></g>)}
        <path d={`M${points.map((x) => `${X(x.at)} ${Y(x.best)}`).join('L')}`} fill="none" stroke={tone} strokeWidth="2" strokeLinejoin="round" />
        {(points.length > 20 ? [last] : points).map((x) => <circle key={x.at} cx={X(x.at)} cy={Y(x.best)} r="4.5" fill={tone} stroke="var(--surface)" strokeWidth="2" />)}
        <text className="end" x="290" y={Y(last.best) + 5}>{last.best}</text>
        {!sameDay && <text x="26" y="122">{shortDate(a)}</text>}<text x="278" y="122" textAnchor="end">{shortDate(b)}</text>
      </svg>
      <p className="quiet small mid">{e.seconds ? 'Seconds' : 'Reps'} in your best set{e.side ? ', each side' : ''}{e.gear.includes('15 lb') ? ', with 15 lb' : ''}</p>
    </div>
  );
}

function Circuits({ logs }: { logs: WorkoutLog[] }) {
  const done = logs.filter((l) => l.key === 'circuit').reverse(), [open, setOpen] = useState(false);
  if (!done.length) return null;
  return (
    <section className="card slim">
      <button className="fold row" aria-expanded={open} onClick={() => setOpen(!open)}><h2>{DAYS.circuit.title}</h2><span className="quiet">Latest: {describeLog(done[0]).toLowerCase()}<Chevron /></span></button>
      {open && <ul className="scores inside">{done.map((l) => <li key={l.finishedAt}>
        <span>{shortDate(l.finishedAt)}<br /><span className="quiet">{!l.amrap ? 'No clock' : isFull(l.amrap) ? `${l.amrap.minutes} min` : `Stopped at ${clock(l.amrap.seconds)} of ${l.amrap.minutes} min`}, {repsLabel(l.amrap?.level)} a circuit</span></span>
        <b>{describeLog(l)}</b>
      </li>)}</ul>}
    </section>
  );
}
