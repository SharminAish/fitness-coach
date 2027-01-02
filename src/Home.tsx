import { useEffect, useState, type CSSProperties } from 'react';
import { Stage } from './Figure';
import { DAYS, LIBRARY, ORANGE, TONES, type DayKey, type Muscle } from './library';
import type { MoveName } from './motion';
import { circuitsDone, combine, dose, movesFor, target, trainedYesterday, upcoming, week, type Mode, type WorkoutLog } from './plan';
import { RecoveryPanel } from './Recovery';
import { asName, type LastCopy } from './copies';
import { Reminder } from './Backup';
import { RunLog, Runner, type View } from './RunLog';
import { dayOf, length, miles, type Run } from './runs';
import { Chevron } from './bits';
import { toneOf } from './months';
import { describe, describeLog, lastLike, MOVES, repsLabel, repsText, suggest, type Minutes } from './amrap';
import { loadChoice, loadMinutes, loadMode, loadName, saveChoice, saveMinutes, saveMode, saveName } from './storage';

const Dot = ({ muscle }: { muscle: Muscle }) => <i className="dot" style={{ background: TONES[muscle].tone }} />;

/** The line above the date. Tapping it lets the name be typed or changed in place. */
function Greeting() {
  const [name, setName] = useState(loadName), [typing, setTyping] = useState(false);
  const keep = (text: string) => { const next = asName(text); if (saveName(next)) setName(next); setTyping(false); };
  if (typing) return <label className="greet" data-hold>Lock In <input autoFocus aria-label="Your first name" placeholder="your name" defaultValue={name} maxLength={20} autoComplete="given-name" autoCapitalize="words" autoCorrect="off" spellCheck={false} enterKeyHint="done"
    onBlur={(e) => keep(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></label>;
  return <button className="greet" aria-label={name ? `Lock In ${name}. Change name` : 'Lock In. Add your name'} onClick={() => setTyping(true)}>{name ? `Lock In ${name}...` : <>Lock In... <span>add your name</span></>}</button>;
}

interface Props { now: Date; logs: WorkoutLog[]; runs: Run[]; onRuns: (r: Run[]) => boolean; justFinished: boolean; copy: LastCopy | null; onBackUp: () => Promise<boolean>; onStart: (key: DayKey, mode: Mode, minutes: Minutes) => void }

export function Home({ now, logs, runs, onRuns, justFinished, copy, onBackUp, onStart }: Props) {
  const today = now.getDay();
  const [mode, setMode] = useState<Mode>(loadMode);
  const [minutes, setMinutes] = useState<Minutes>(loadMinutes);
  const [choice, setChoice] = useState(loadChoice), last = lastLike(logs, minutes, choice.level), next = suggest(logs, choice);
  const choose = (level: number) => { const c = { level, since: now.getTime() }; setChoice(c); saveChoice(c); };
  const [sel, setSel] = useState(today);
  const [borrowed, setBorrowed] = useState<'day' | 'circuit' | null>(null); // doing another day's workout, or the circuit, today
  const [picked, setPicked] = useState<MoveName | null>(null);
  const [listed, setListed] = useState(false); // the exercises stay folded away until asked for
  const show = (i: number) => { setSel(i); setBorrowed(null); setPicked(null); };
  useEffect(() => show(today), [today]);

  const days = week(now, combine(logs)), day = days[sel], circuit = borrowed === 'circuit' || (day.key === 'circuit' && !!borrowed);
  const key = circuit ? 'circuit' : day.key, log = borrowed ? undefined : day.log;
  const canStart = !!key && !log; // any day's workout can be started today
  const moves = log ? log.sets.map((x) => x.move) : key ? movesFor(key, mode) : [], shown = picked && moves.includes(picked) ? picked : moves[0];
  const runsOn = (i: number) => { const d = dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - today + i)); return runs.filter((r) => r.day === d); }, ran = (i: number) => runsOn(i).length > 0;
  // The week above already shows which day this is, so only say what it can't.
  const note = circuit ? `Optional, about ${minutes + 5} min` : log ? ['Done', circuitsDone(log)].filter(Boolean).join(', ') : borrowed ? '' : day.movedFrom ? `Moved from ${day.movedFrom}` : day.skipped ? 'Skipped' : key ? '' : runsOn(sel).map((r) => `Ran ${miles(r)} mi in ${length(r.secs)}`).join(', ');
  const [runView, setRunView] = useState<View | null>(null), logRun = () => setRunView({ at: 'form' });
  const then = upcoming(now, logs), again = borrowed && day.log;
  const pick = (m: Mode) => { setMode(m); saveMode(m); };

  return (
    <main className="screen">
      <header className="row today-line">
        <div><Greeting /><p className="quiet small">{now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</p></div>
        <Runner className="icon tool" onClick={logRun} />
        <RunLog now={now} logs={logs} runs={runs} onRuns={onRuns} view={runView} onView={setRunView} />
      </header>
      <div className="week">
        {days.map((d) => (
          <button key={d.index} className={[d.today && 'today', d.log && 'done', d.skipped && 'skipped', ran(d.index) && 'ran'].filter(Boolean).join(' ')} aria-pressed={d.index === sel} onClick={() => show(d.index)}
            style={{ '--lead': d.key ? toneOf(d.key) : 'transparent' } as CSSProperties}
            aria-label={`${d.long}, ${d.key ? DAYS[d.key].title : 'rest'}${d.log ? ', done' : d.skipped ? ', skipped' : ''}${ran(d.index) ? ', run' : ''}`}>
            <span>{d.long.slice(0, 3)}</span><b>{d.date}{ran(d.index) && <i />}</b>
            <span className="dots">{d.key === 'circuit' ? <i className="dot" style={{ background: ORANGE }} /> : d.key && DAYS[d.key].focus.map((m) => <Dot key={m} muscle={m} />)}</span>
          </button>
        ))}
      </div>
      <p className="key quiet">{(['mon', 'wed', 'fri'] as const).map((k) => <span key={k}><i className="dot" style={{ background: toneOf(k) }} />{DAYS[k].title}</span>)}<span><i className="dot" style={{ background: ORANGE }} />AMRAP</span><span><i className="dot ran" />Run</span></p>
      <Reminder now={now} logs={logs} runs={runs} copy={copy} onBackUp={onBackUp} />
      <section className="card">
        {/* The key starts the figure afresh when the exercise changes. */}
        {shown && <Stage key={shown} move={shown} label={LIBRARY[shown].name} stage={TONES[LIBRARY[shown].muscle].stage} />}
        <div>
          {note && <p className="quiet">{note}</p>}
          <h1>{key ? DAYS[key].title : 'Rest Day'}</h1>
          {!key && sel >= today && <p className="quiet">Optional</p>}
        </div>
        {canStart && <>
          {circuit ? <>
            <div className="switch">{([10, 15] as const).map((m) => <button key={m} aria-pressed={minutes === m} onClick={() => { setMinutes(m); saveMinutes(m); }}>{m}-minute clock</button>)}</div>
            <p>Do these {moves.length} moves in order and repeat until time runs out. Go at a pace that keeps your form.</p>
            {next !== null && <div className="offer">
              <p>{next > choice.level ? "You've had two steady sessions in a row. Ready for" : 'Last time felt too hard. Go back to'} {repsLabel(next)}? Everything else stays the same.</p>
              <div className="split"><button className="outline" onClick={() => choose(next)}>{next > choice.level ? 'Step up' : 'Go back'}</button><button className="outline" onClick={() => choose(choice.level)}>Stay here</button></div>
            </div>}
            {last && <p className="quiet">Last time: {describe(last)}</p>}
          </> : <div className="switch">
            <button aria-pressed={mode === 'full'} onClick={() => pick('full')}>Full Workout</button>
            <button aria-pressed={mode === 'short'} onClick={() => pick('short')}>Quick Workout</button>
          </div>}
          {!circuit && trainedYesterday(now, logs) && <p className="quiet">You trained yesterday, so Quick Workout is a good pick today.</p>}
        </>}
        {log ? <div className="row after">
          <p>Next: {then.day}, {DAYS[then.key].title}</p>
          <button className="outline" onClick={() => setBorrowed('day')}>Do it again</button>
        </div> : (key || sel >= today) && <div className="split">
          {circuit || again ? <button className="outline" onClick={() => show(sel)}>Back</button>
            : <button className="outline" onClick={() => { setBorrowed('circuit'); setPicked(null); }}>{DAYS.circuit.title}</button>}
          {canStart ? <button className="primary" onClick={() => onStart(key, circuit ? 'short' : mode, minutes)}>Start</button>
            : <Runner className="outline" onClick={logRun} />}
        </div>}
        {key && <div className="moveset">
          <button className="fold row" aria-expanded={listed} onClick={() => setListed(!listed)}><h2>{day.today || borrowed ? 'Today' : day.long}'s Workout</h2><Chevron /></button>
          {listed && <>
          {day.also && log && <p className="quiet">You also did the {day.also}.</p>}
          {log?.key === 'circuit' && <p className="quiet">{describeLog(log)}{log.amrap && `, ${log.amrap.minutes}-minute clock`}</p>}
          <ul className="list">
            {!log && <li><div><i className="dot" /><span>Warm-up, hips and ankles</span><span className="quiet">{mode === 'full' && !circuit ? '5 min' : '2 min'}</span></div></li>}
            {moves.map((m) => <li key={m}><button aria-pressed={m === shown} onClick={() => setPicked(m)}>
              <Dot muscle={LIBRARY[m].muscle} /><span>{LIBRARY[m].name}</span><span className="quiet">{log?.key === 'circuit' ? `${log.sets.find((x) => x.move === m)!.reps.reduce((a, b) => a + b, 0)} reps` : log ? log.sets.find((x) => x.move === m)!.reps.join(', ') : circuit || key === 'circuit' ? repsText(MOVES.indexOf(m), choice.level) : dose(LIBRARY[m], mode, target(logs, m))}</span></button></li>)}
            {!log && <li><div><i className="dot" /><span>Stretch</span><span className="quiet">{mode === 'full' && !circuit ? '3 min' : '2 min'}</span></div></li>}
          </ul>
          </>}
        </div>}
      </section>
      <RecoveryPanel logs={logs} runs={runs} now={now.getTime()} startOpen={justFinished} />
    </main>
  );
}
