import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Figure, PLAYS } from './Figure';
import { DAYS, LIBRARY, TONES, type Exercise } from './library';
import { frames, type LooseMove, type MoveName } from './motion';
import { lastSets, movesFor, setsPer, unit, type Feel, type WorkoutLog } from './plan';
import { chime, unlockSound, useAwake } from './device';
import { position, reduce, remaining, setsDone, started, type Action, type Session } from './session';
import { LOOSE } from './warmup';
import { Amrap, AmrapSummary } from './Amrap';

interface Props { session: Session; logs: WorkoutLog[]; saveFailed: boolean; onChange: (s: Session) => void; onLeave: () => void; onSave: () => void }

export function Workout({ session: s, logs, saveFailed, onChange, onLeave, onSave }: Props) {
  useAwake();
  const [now, setNow] = useState(Date.now);
  const live = useRef({ s, onChange }); live.current = { s, onChange };
  const act = (a: Action) => { unlockSound(); const t = Date.now(); setNow(t); onChange(reduce(s, a, t)); };
  useEffect(() => {
    // Timers follow the real clock, so they stay right after the phone locks or the app is hidden.
    const tick = () => {
      const t = Date.now(), { s, onChange } = live.current, next = reduce(s, { type: 'tick' }, t);
      setNow(t);
      if (next !== s) { chime(); onChange(next); }
    };
    const id = setInterval(tick, 200);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, []);

  const secs = Math.ceil(remaining(s, now) / 1000), share = s.total ? (remaining(s, now) / s.total) * 100 : 0;
  const end = () => (started(s) ? act({ type: 'end' }) : onLeave());
  if (s.amrap && s.phase === 'amrap') return <Amrap s={s} a={s.amrap} now={now} secs={secs} share={share} act={act} end={end} />;
  if (s.amrap && s.phase === 'summary') return <AmrapSummary s={s} a={s.amrap} logs={logs} saveFailed={saveFailed} act={act} onLeave={onLeave} onSave={onSave} />;
  if (s.phase === 'summary') return <Summary s={s} logs={logs} saveFailed={saveFailed} act={act} onLeave={onLeave} onSave={onSave} />;
  if (s.phase === 'warm' || s.phase === 'stretch') return <LooseStep s={s} secs={secs} share={share} act={act} end={end} />;
  if (s.phase === 'rest') return <Rest s={s} secs={secs} share={share} act={act} />;
  return <SetStep key={position(s)?.i} s={s} logs={logs} secs={secs} act={act} end={end} />;
}

export const SaveFailed = () => <p role="alert">This phone wouldn't save the workout. Check that private browsing is off, then try again.</p>;
export const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
export const Bar = ({ percent, thick }: { percent: number; thick?: boolean }) => <div className={thick ? 'meter thick' : 'meter'}><i style={{ width: `${percent}%` }} /></div>;

export function Top({ left, right }: { left: ReactNode; right: string }) {
  return <header className="row quiet top">{left}<span>{right}</span></header>;
}

/** The big drawing. The figure does the exercise twice and stops; a tap anywhere on it plays it again. */
export function Stage({ move, label, stage }: { move: MoveName | LooseMove; label: string; stage: string }) {
  const [run, setRun] = useState(0), [done, setDone] = useState(false);
  useEffect(() => {
    setDone(false);
    const id = setTimeout(() => setDone(true), parseFloat(frames(move).dur) * PLAYS * 1000);
    return () => clearTimeout(id);
  }, [move, run]);
  return (
    <button className="stage big" style={{ backgroundColor: stage }} onClick={() => setRun(run + 1)} aria-label={`Show ${label} again`}>
      <Figure move={move} label={`Figure doing: ${label}`} run={run} />
      {done && <svg className="replay" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" /></svg>}
    </button>
  );
}

export const HowButton = ({ open, onClick }: { open: boolean; onClick: () => void }) => (
  <button className="icon" aria-label="How to do it" aria-expanded={open} onClick={onClick}>
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.6 9.6a2.5 2.5 0 1 1 3.7 2.2c-.9.5-1.3 1-1.3 1.9M12 16.6v.1" /></svg>
  </button>
);
export const How = ({ e }: { e: Exercise }) => (
  <div className="how">
    <ol>{e.steps.map((t) => <li key={t}>{t}</li>)}</ol>
    <p className="quiet">Avoid: {e.avoid}</p><p className="quiet">Works: {e.works}</p><p className="quiet">(Tip: {e.tip})</p>
  </div>
);

export type Act = (a: Action) => void;

function LooseStep({ s, secs, share, act, end }: { s: Session; secs: number; share: number; act: Act; end: () => void }) {
  const part = s.phase as 'warm' | 'stretch', plan = LOOSE[part][s.mode], m = plan.moves[s.step], half = secs <= plan.seconds / 2;
  const chimed = useRef(-1), [how, setHow] = useState(false);
  useEffect(() => setHow(false), [m]);
  useEffect(() => { if (m.sides && half && secs > 0 && chimed.current !== s.step) { chimed.current = s.step; chime(); } }, [m, half, secs, s.step]);
  return (
    <main className="session">
      <Top left={<button onClick={end}>End workout</button>} right={`${part === 'warm' ? 'Warm-up' : 'Stretch'} ${s.step + 1} of ${plan.moves.length}`} />
      <Bar percent={(s.step / plan.moves.length) * 100} />
      <div className="fill">
        <Stage key={m.move} move={m.move} label={m.name} stage={part === 'warm' ? '#4a3b26' : '#34402f'} />
        <div className="row name"><h1>{m.name}</h1><HowButton open={how} onClick={() => setHow(!how)} /></div>
        {how && <div className="how"><p>{m.cue}</p></div>}
      </div>
      <div className="count"><b>{clock(secs)}</b><span className="quiet">{m.sides ? (half ? 'Second side' : 'First side') : 'Move gently'}</span></div>
      <Bar percent={share} thick />
      <div className="pair">
        <button className="outline" onClick={() => act({ type: 'pause' })}>{s.endAt === null ? 'Resume' : 'Pause'}</button>
        <button className="primary" onClick={() => act({ type: 'next' })}>Next</button>
      </div>
      <div className="row center">
        {part === 'stretch' && !position(s) && <button className="text" onClick={() => act({ type: 'undo' })}>Undo last set</button>}
        <button className="text" onClick={() => act({ type: 'skipAll' })}>{part === 'warm' ? 'Skip the warm-up' : 'Skip the stretch'}</button>
      </div>
    </main>
  );
}

function SetStep({ s, logs, secs, act, end }: { s: Session; logs: WorkoutLog[]; secs: number; act: Act; end: () => void }) {
  const [how, setHow] = useState(false);
  const at = position(s)!, moves = movesFor(s.key, s.mode), move = moves[at.i], e = LIBRARY[move], last = lastSets(logs, move), holding = s.phase === 'hold';
  return (
    <main className="session">
      <Top left={<button onClick={end}>End workout</button>} right={`Exercise ${at.i + 1} of ${moves.length}`} />
      <Bar percent={(setsDone(s) / (moves.length * setsPer(s.mode))) * 100} />
      <div className="fill">
        <Stage move={move} label={e.name} stage={TONES[e.muscle].stage} />
        <div className="row name">
          <div><h1>{e.name}</h1><p className="quiet">{e.gear}</p></div>
          <HowButton open={how} onClick={() => setHow(!how)} />
        </div>
        {how ? <How e={e} /> : <ul className="sets">
          {Array.from({ length: setsPer(s.mode) }, (_, k) => <li key={k} className={k === at.set ? '' : 'quiet'}>
            <span>Set {k + 1}</span><span className="quiet">{last?.reps[k] !== undefined ? `Last time ${last.reps[k]}` : last ? '' : 'First time'}</span><b>{s.sets[at.i][k] ?? (k === at.set ? 'Now' : 'To do')}</b>
          </li>)}
        </ul>}
      </div>
      {holding ? <>
        <div className="count"><b>{clock(secs)}</b><span className="quiet">Hold still and breathe</span></div>
        <button className="outline" onClick={() => act({ type: 'stopHold' })}>Stop here</button>
      </> : <>
        <div className="stepper">
          <button aria-label="Fewer" onClick={() => act({ type: 'reps', by: e.seconds ? -5 : -1 })}>−</button>
          <div aria-live="polite"><b>{s.reps}</b><span className="quiet">{unit(e)}</span></div>
          <button aria-label="More" onClick={() => act({ type: 'reps', by: e.seconds ? 5 : 1 })}>+</button>
        </div>
        {e.seconds ? <button className="primary" disabled={!s.reps} onClick={() => act({ type: 'hold' })}>Start the {s.reps}-second hold</button>
          : <button className="primary" disabled={!s.reps} onClick={() => act({ type: 'log' })}>Finish set {at.set + 1}</button>}
      </>}
    </main>
  );
}

function Rest({ s, secs, share, act }: { s: Session; secs: number; share: number; act: Act }) {
  const at = position(s)!, e = LIBRARY[movesFor(s.key, s.mode)[at.i]], n = setsDone(s);
  return (
    <main className="session">
      <Top left={<button onClick={() => act({ type: 'undo' })}>Undo last set</button>} right={n === 1 ? '1 set done' : `${n} sets done`} />
      <div className="fill rest">
        <p className="quiet">Rest</p>
        <b className="clock">{clock(secs)}</b>
        <Bar percent={share} thick />
        <button className="outline pill" onClick={() => act({ type: 'addRest' })}>Add 15 seconds</button>
      </div>
      <div className="card next"><p className="quiet">Next</p><h1>{e.name}</h1><p className="quiet">Set {at.set + 1} of {setsPer(s.mode)}, {s.targets[at.i]} {unit(e)}. {e.gear}.</p></div>
      <button className="primary" onClick={() => act({ type: 'next' })}>I'm ready</button>
    </main>
  );
}

export const FEELS: [Feel, string, string][] = [
  ['easy', 'Too easy', 'Next time I’ll ask for a little more.'],
  ['right', 'Just right', 'Next time stays the same.'],
  ['hard', 'Too hard', 'Next time I’ll ask for a little less. The tips show easier versions.']
];

function Summary({ s, logs, saveFailed, act, onLeave, onSave }: { s: Session; logs: WorkoutLog[]; saveFailed: boolean; act: Act; onLeave: () => void; onSave: () => void }) {
  const [sure, setSure] = useState(false);
  const moves = movesFor(s.key, s.mode), minutes = Math.max(1, Math.round((s.activeAt - s.startedAt) / 60_000)), n = setsDone(s), done = !position(s);
  return (
    <main className="session">
      <div className="fill">
        <div className="head"><h1>{done ? 'Workout done' : 'Ending early'}</h1><p className="quiet">{DAYS[s.key].title}, {minutes} min, {n} {n === 1 ? 'set' : 'sets'}</p></div>
        <ul className="sets">
          {moves.map((m, i) => {
            const now = s.sets[i], last = lastSets(logs, m), diff = last ? now.reduce((a, r, k) => a + r - (last.reps[k] ?? r), 0) : 0;
            return now.length > 0 && <li key={m}><span>{LIBRARY[m].name}</span><b>{now.join(', ')}</b><span className={diff > 0 ? 'up' : 'quiet'}>{!last ? 'New' : diff > 0 ? `+${diff}` : diff < 0 ? `−${-diff}` : 'Same'}</span></li>;
          })}
        </ul>
        <div>
          <h2>How did it feel?</h2>
          <div className="feels">{FEELS.map(([f, name]) => <button key={f} aria-pressed={s.feel === f} onClick={() => act({ type: 'feel', feel: f })}>{name}</button>)}</div>
          <p className="quiet">{FEELS.find(([f]) => f === s.feel)?.[2] ?? 'Your answer sets the numbers for next time.'}</p>
        </div>
      </div>
      {saveFailed && <SaveFailed />}
      <button className="primary" onClick={onSave}>Save workout</button>
      <div className="row">
        {done ? <span /> : <button className="text" onClick={() => act({ type: 'resume' })}>Keep going</button>}
        <button className="text" onClick={() => (sure ? onLeave() : setSure(true))}>{sure ? 'Tap again to delete it' : 'Don’t save'}</button>
      </div>
    </main>
  );
}
