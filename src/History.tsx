import { useState } from 'react';
import { Calendar } from './Calendar';
import { clock } from './Workout';
import { describeLog, isFull, repsLabel } from './amrap';
import { Backup } from './Backup';
import { Chevron, shortDate } from './bits';
import { progress, type Progress } from './months';
import type { Backup as Copy, LastCopy } from './copies';
import { DAYS, LIBRARY, TONES } from './library';
import { combine, fewestCircuits, setCircuits, type WorkoutLog } from './plan';
import type { Run } from './runs';

interface Props { now: Date; logs: WorkoutLog[]; onLogs: (l: WorkoutLog[]) => boolean; runs: Run[]; copy: LastCopy | null; onBackUp: () => Promise<boolean>; onRestore: (b: Copy) => boolean }

export function History({ now, logs, onLogs, runs, copy, onBackUp, onRestore }: Props) {
  const shown = combine(logs);
  return (
    <main className="screen">
      <h1>History</h1>
      <section className="card tight"><Calendar now={now} logs={shown} runs={runs} fewest={(l) => fewestCircuits(logs, l)} onCircuits={(l, n) => onLogs(setCircuits(logs, l, n, Date.now()))} /></section>
      <Stronger logs={shown} />
      <Circuits logs={logs} />
      <Backup logs={logs} runs={runs} copy={copy} onBackUp={onBackUp} onRestore={onRestore} />
    </main>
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
