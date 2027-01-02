import { useState, type CSSProperties, type ReactNode } from 'react';
import { describeLog } from './amrap';
import { Chevron } from './bits';
import { DAYS, LIBRARY } from './library';
import { month, toneOf, type Cell } from './months';
import { circuitsDone, wholeCircuits, type WorkoutLog } from './plan';
import { dateOf, length, miles, pace, type Run } from './runs';

const many = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
const Arrow = ({ back, ...p }: { back?: boolean; 'aria-label': string; disabled: boolean; onClick: () => void }) =>
  <button className="icon" {...p}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={back ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6'} /></svg></button>;

interface Props {
  now: Date; logs: WorkoutLog[]; runs: Run[];
  /** For the run window: how to draw a day's runs. Workouts are then only shown, not editable. */
  runDay?: (runs: Run[]) => ReactNode;
  /** Corrects the circuits of a Quick Workout, down to the fewest allowed. */
  onCircuits?: (l: WorkoutLog, n: number) => boolean; fewest?: (l: WorkoutLog) => number;
  /** A day to open on, instead of the latest one this month. */
  start?: string;
}
/** The month, with the whole year one tap away. History and the run window share it. */
export function Calendar({ now, logs, runs, runDay, start, onCircuits, fewest }: Props) {
  const open = start ? dateOf(start) : now;
  const [at, setAt] = useState({ y: open.getFullYear(), m: open.getMonth() }), [yearOpen, setYearOpen] = useState(false), [picked, setPicked] = useState<number | null>(start ? open.getDate() : null);
  const index = at.y * 12 + at.m, monthOf = (d: Date) => d.getFullYear() * 12 + d.getMonth(), to = monthOf(now);
  const from = Math.min(to, ...logs.slice(0, 1).map((l) => monthOf(new Date(l.finishedAt))), ...runs.slice(0, 1).map((r) => monthOf(dateOf(r.day))));
  const go = (i: number) => { setAt({ y: Math.floor(i / 12), m: i % 12 }); setPicked(null); };
  const turn = (by: number) => (yearOpen ? go(Math.min(to, Math.max(from, index + 12 * by))) : go(index + by));
  const data = month(at.y, at.m, logs, now, runs), count = data.cells.reduce((n, c) => n + c.runs.length, 0), busy = (c: Cell) => c.logs.length + c.runs.length > 0;
  // Opens on the latest active day of the month, until another day is tapped.
  const day = data.cells.find((c) => c.date === (picked ?? data.cells.filter((c) => (runDay ? c.runs.length > 0 : busy(c))).at(-1)?.date)), title = day && new Date(at.y, at.m, day.date).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  const legend = <p className="legend quiet small"><span><span className="trio">{(['mon', 'wed', 'fri', 'circuit'] as const).map((k) => <i key={k} className="dot" style={{ background: toneOf(k) }} />)}</span>Workout</span><span><i className="dot ran" />Cardio</span><span><i className="dot hollow" />Missed</span></p>;
  return <>
    <div className="row months">
      <div className="row">
        <Arrow back aria-label={yearOpen ? 'Year before' : 'Month before'} disabled={yearOpen ? at.y <= Math.floor(from / 12) : index <= from} onClick={() => turn(-1)} />
        <h2>{yearOpen ? at.y : new Date(at.y, at.m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
        <Arrow aria-label={yearOpen ? 'Year after' : 'Month after'} disabled={yearOpen ? at.y >= now.getFullYear() : index >= to} onClick={() => turn(1)} />
      </div>
      <button className="icon" aria-label="Whole year" aria-expanded={yearOpen} onClick={() => setYearOpen(!yearOpen)}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z" /></svg>
      </button>
    </div>
    {yearOpen ? <>
      <div className="year">{Array.from({ length: 12 }, (_, m) => {
        const d = month(at.y, m, logs, now, runs), i = at.y * 12 + m, sum = (k: 'logs' | 'runs') => d.cells.reduce((a, c) => a + c[k].length, 0), name = new Date(at.y, m, 1);
        return <button key={m} disabled={i < from || i > to} aria-current={i === to ? 'date' : undefined} aria-label={`${name.toLocaleDateString('en-US', { month: 'long' })}, ${many(sum('logs'), 'workout')}, ${many(sum('runs'), 'run')}`} onClick={() => { go(i); setYearOpen(false); }}>
          <span>{name.toLocaleDateString('en-US', { month: 'short' })}</span>
          <span className="mini">{Array.from({ length: d.blanks }, (_, k) => <i key={'b' + k} className="none" />)}{d.cells.map((c) => <i key={c.date} className={busy(c) ? 'on' : c.missed && 'miss'} style={{ background: c.tone && c.runs.length ? `radial-gradient(var(--ink) 1.6px, ${c.tone} 2px)` : c.tone ?? (c.runs.length ? 'var(--ink)' : undefined) }} />)}</span>
        </button>;
      })}</div>
      {legend}
      <p className="quiet small mid">Tap a month to open it</p>
    </> : <>
      <div className="cal">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="quiet small" aria-hidden="true">{d}</span>)}
        {Array.from({ length: data.blanks }, (_, k) => <span key={'b' + k} />)}
        {data.cells.map((c) => (
          <button key={c.date} disabled={c.later} className={[c.today && 'now', c.tone && 'on', c.missed && 'miss', c.runs.length && 'ran'].filter(Boolean).join(' ')} style={{ '--tone': c.tone } as CSSProperties} aria-pressed={c === day} onClick={() => setPicked(c.date)}
            aria-label={`${new Date(at.y, at.m, c.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}${c.logs.map((l) => `, ${DAYS[l.key].title}`).join('')}${c.runs.length ? `, ${many(c.runs.length, 'run')}` : ''}${c.missed ? `, missed ${DAYS[c.missed].title}` : ''}`}><b>{c.date}{c.runs.length > 0 && <i />}</b></button>
        ))}
      </div>
      {legend}
      {runDay ? day && <div className="rule">
        <p className="quiet small">{title}</p>
        {runDay(day.runs)}
        {day.logs.map((l) => <p key={l.finishedAt} className="row did"><span><i className="dot" style={{ background: toneOf(l.key) }} />{DAYS[l.key].title}</span><span className="quiet">{about(l)}</span></p>)}
        {!day.logs.length && day.missed && <p className="only">{DAYS[day.missed].title}, missed</p>}
        {!busy(day) && !day.missed && <p className="only">Nothing logged</p>}
      </div> : <>
        <Sum done={data.done} planned={data.planned} extra={data.extra} circuits={data.circuits} runs={count} any={logs.length > 0} />
        {day && <Day key={`${index}-${day.date}`} title={title!} logs={day.logs} runs={day.runs} onCircuits={onCircuits} fewest={fewest} missed={day.missed && DAYS[day.missed].title} />}
      </>}
    </>}
  </>;
}

/** "11 of 13 planned workouts done, plus 2 AMRAP Circuits and 6 runs" */
function Sum({ done, planned, extra, circuits, runs, any }: { done: number; planned: number; extra: number; circuits: number; runs: number; any: boolean }) {
  const more = [extra && many(extra, circuits === extra ? DAYS.circuit.title : 'extra workout'), runs && many(runs, 'run')].filter(Boolean).join(' and ');
  return <p className="rule">{planned > 0 && <><b>{done} of {planned}</b> planned workout{planned === 1 ? '' : 's'} done{more && ', plus '}</>}{more}{!planned && !more && (any ? 'Nothing logged this month.' : 'Your workouts will show up here.')}</p>;
}

const FELT = { easy: 'Felt too easy', right: 'Felt about right', hard: 'Felt too hard' };
const minutes = (l: WorkoutLog) => `${Math.max(1, Math.round((l.finishedAt - l.startedAt) / 60_000))} min`;
const about = (l: WorkoutLog) => [circuitsDone(l), minutes(l)].filter(Boolean).join(', ');

const Moves = ({ sets }: { sets: WorkoutLog['sets'] }) => <>{sets.filter((s) => s.move in LIBRARY).map((s) => <p key={s.move} className="row"><span>{LIBRARY[s.move].name}</span><span>{s.reps.join(', ')} {LIBRARY[s.move].seconds ? 'sec' : 'reps'}</span></p>)}</>;

const MOST = 9;
/** A Quick Workout's exercises, with a way to correct how many circuits were done. The reps show what will be saved. */
function Quick({ log, least, onSave }: { log: WorkoutLog; least: number; onSave: (n: number) => boolean }) {
  const was = wholeCircuits(log), [n, setN] = useState<number | null>(null), [failed, setFailed] = useState(false);
  const sets = n === null || n === was ? log.sets : log.sets.map((s) => ({ ...s, reps: Array.from({ length: n }, (_, i) => s.reps[i] ?? s.reps.at(-1)!) }));
  return <>
    <Moves sets={sets} />
    {n === null ? <button className="text edit" onClick={() => setN(was)}>Edit circuits</button> : <>
      <div className="count-edit"><button aria-label="One circuit fewer" disabled={n <= least} onClick={() => setN(n - 1)}>−</button><span aria-live="polite">{n} circuit{n === 1 ? '' : 's'}</span><button aria-label="One circuit more" disabled={n >= MOST} onClick={() => setN(n + 1)}>+</button></div>
      {failed && <p role="alert">That couldn't be saved. Please try again.</p>}
      <div className="split"><button className="outline" onClick={() => setN(null)}>Cancel</button><button className="primary" onClick={() => (n === was || onSave(n) ? setN(null) : setFailed(true))}>Save</button></div>
    </>}
  </>;
}

function Day({ title, logs, runs, missed, onCircuits, fewest }: { title: string; logs: WorkoutLog[]; runs: Run[]; missed?: string } & Pick<Props, 'onCircuits' | 'fewest'>) {
  const [open, setOpen] = useState<number | null>(null), flip = (id: number) => setOpen(open === id ? null : id);
  return (
    <div className="rule">
      <p className="quiet small">{title}</p>
      {!logs.length && (missed || !runs.length) && <p className="only">{missed ? `${missed}, missed` : 'No workout'}</p>}
      <ul className="list">
        {logs.map((l) => <li key={l.finishedAt}>
          <button aria-expanded={open === l.finishedAt} onClick={() => flip(l.finishedAt)}><i className="dot" style={{ background: toneOf(l.key) }} /><span>{DAYS[l.key].title}</span><span className="quiet">{about(l)}</span><Chevron size={14} /></button>
          {open === l.finishedAt && <div className="detail quiet">
            {onCircuits && fewest && l.key !== 'circuit' && l.mode === 'short' && wholeCircuits(l) > 0 ? <Quick key={wholeCircuits(l)} log={l} least={fewest(l)} onSave={(n) => onCircuits(l, n)} />
              : l.key === 'circuit' ? <p className="row"><span>{l.amrap ? `${l.amrap.minutes}-minute clock` : 'No clock'}</span><span>{describeLog(l)}</span></p>
              : <Moves sets={l.sets} />}
            {l.feel && <p>{FELT[l.feel]}</p>}
          </div>}
        </li>)}
        {runs.map((r) => <li key={r.id}>
          <button aria-expanded={open === r.id} onClick={() => flip(r.id)}><i className="dot ran" /><span>Run</span><span className="quiet">{miles(r)} mi, {length(r.secs)}</span><Chevron size={14} /></button>
          {open === r.id && <div className="detail quiet">
            <p className="row"><span>Pace</span><span>{pace(r.secs, r.dist)} a mile</span></p>
            {r.bpm && <p className="row"><span>Avg. Heart Rate</span><span>{r.bpm} BPM</span></p>}
          </div>}
        </li>)}
      </ul>
    </div>
  );
}
