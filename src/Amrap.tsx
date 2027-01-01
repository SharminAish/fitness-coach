import { useEffect, useRef, useState } from 'react';
import { Stage } from './Figure';
import { LIBRARY, TONES } from './library';
import type { WorkoutLog } from './plan';
import { chime, useCountdown } from './device';
import type { Session } from './session';
import { describe, isFull, lastLike, MOVES, repsText } from './amrap';
import { Bar, clock, FEELS, How, HowButton, SaveFailed, Top, type Act } from './Workout';

type Running = NonNullable<Session['amrap']>;
const Dot = ({ i }: { i: number }) => <i className="dot" style={{ background: TONES[LIBRARY[MOVES[i]].muscle].tone }} />;

/** The clock, the circuit counter and the list of moves on one screen, so nothing needs a tap in the middle of a circuit. */
export function Amrap({ s, a, now, secs, share, act, end }: { s: Session; a: Running; now: number; secs: number; share: number; act: Act; end: () => void }) {
  const [shown, setShown] = useState(0), [how, setHow] = useState(false), e = LIBRARY[MOVES[shown]];
  const running = s.endAt !== null, fresh = !running && s.left === s.total, over = !running && !s.left;
  const rest = running && a.breakEnd !== null ? Math.max(0, Math.ceil((a.breakEnd - now) / 1000)) : 0;
  useCountdown(running ? a.breakEnd : null);
  const was = useRef(rest);
  useEffect(() => { if (was.current > 0 && rest === 0 && a.breakEnd !== null) chime(); was.current = rest; }, [rest, a.breakEnd]);
  return (
    <main className="session">
      <Top left={<button onClick={end}>End workout</button>} right={fresh ? `${a.minutes} minutes` : running || over ? `Circuit ${a.rounds + 1}` : 'Paused'} />
      <div className="row amrap">
        <div className="count"><b>{clock(secs)}</b><span className="quiet">{over ? "Time's up" : 'Time left'}</span></div>
        <div className="count" aria-live="polite"><b>{a.rounds}</b><span className="quiet">{a.rounds === 1 ? 'Circuit done' : 'Circuits done'}</span></div>
      </div>
      <Bar percent={share} thick />
      <div className="fill">
        <Stage big key={MOVES[shown]} move={MOVES[shown]} label={e.name} stage={TONES[e.muscle].stage} />
        {how && <How e={e} />}
        <ul className="list moves">{MOVES.map((m, i) => <li key={m}><button aria-pressed={i === shown} onClick={() => { setShown(i); setHow(false); }}><Dot i={i} /><span>{LIBRARY[m].name}</span><span className="quiet">{repsText(i, a.level)}</span></button>{i === shown && <HowButton open={how} onClick={() => setHow(!how)} />}</li>)}</ul>
      </div>
      {fresh && <p className="quiet">Do the list from top to bottom, then tap Circuit done. No need to rush.</p>}
      {over && <p className="quiet">Partway through a circuit? Finish it at your own pace, or stop here.</p>}
      {over ? <button className="primary tall" onClick={() => act({ type: 'round' })}>I finished it</button>
        : !running ? <button className="primary tall" onClick={() => act({ type: 'pause' })}>{fresh ? 'Start the clock' : 'Resume'}</button>
        : rest ? <button className={rest <= 3 ? 'primary tall soon' : 'outline tall'} onClick={() => act({ type: 'skipBreak' })}>{rest <= 3 ? rest : `Break, ${rest} s. Tap to start circuit ${a.rounds + 1}`}</button>
          : <button className="primary tall" onClick={() => { act({ type: 'round' }); setShown(0); setHow(false); }}>Circuit done</button>}
      {!fresh && <div className="row center">
        {over && <button className="text" onClick={() => act({ type: 'next' })}>Stop here</button>}
        {running && <button className="text" onClick={() => act({ type: 'pause' })}>Pause</button>}
        {a.rounds > 0 && <button className="text" onClick={() => act({ type: 'undoRound' })}>Undo last circuit</button>}
      </div>}
    </main>
  );
}

export function AmrapSummary({ s, a, logs, saveFailed, act, onLeave, onSave }: { s: Session; a: Running; logs: WorkoutLog[]; saveFailed: boolean; act: Act; onLeave: () => void; onSave: () => void }) {
  const [sure, setSure] = useState(false), last = lastLike(logs, a.minutes, a.level ?? 0);
  return (
    <main className="session">
      <div className="fill rest">
        <p className="quiet">AMRAP Circuit, {a.minutes} minutes</p>
        <h1 className="score">{a.rounds ? describe(a) : 'No full circuit yet'}</h1>
        {!isFull(a) ? <p className="quiet">Stopped with {clock(Math.ceil(a.minutes * 60 - a.seconds))} left.</p> : last && <p className="quiet">Last time: {describe(last)}</p>}
        {a.rounds > 0 && <div>
          <p>How did it feel?</p>
          <div className="feels">{FEELS.map(([f, name]) => <button key={f} aria-pressed={s.feel === f} onClick={() => act({ type: 'feel', feel: f })}>{name}</button>)}</div>
          <p className="quiet">{s.feel === 'hard' ? 'Thanks. I won’t suggest more reps yet.' : 'This helps me know when to suggest more reps.'}</p>
        </div>}
      </div>
      {saveFailed && <SaveFailed />}
      {a.rounds > 0 && <button className="primary" onClick={onSave}>Save workout</button>}
      <div className="row center">
        {s.left > 0 && <button className="text" onClick={() => act({ type: 'resume' })}>Keep going</button>}
        <button className="text" onClick={() => (sure ? onLeave() : setSure(true))}>{sure ? 'Tap again to delete it' : 'Don’t save'}</button>
      </div>
    </main>
  );
}
