import { useEffect, useRef, useState } from 'react';
import { body, GROUPS, RICH, shade, type Body } from './body';
import type { Muscle } from './library';
import type { WorkoutLog } from './plan';
import { recovery, when } from './recovery';
import type { Run } from './runs';
import { loadSore, saveSore } from './storage';

/** The names under the figure, in two rows: each column is one workout. */
const NAMES: Muscle[] = ['Legs', 'Back', 'Shoulders', 'Chest', 'Core', 'Arms'];

export function RecoveryPanel({ logs, runs, now, startOpen }: { logs: WorkoutLog[]; runs: Run[]; now: number; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen), [sore, setSore] = useState(loadSore), [picked, setPicked] = useState<Muscle | null>(null);
  const all = recovery(logs, runs, sore, now), busy = all.filter((r) => r.hoursLeft > 0).length, panel = useRef<HTMLElement>(null);
  const shown = all.find((r) => r.muscle === picked);
  const mark = () => { const { [picked!]: was, ...rest } = sore, next = shown!.sore ? rest : { ...rest, [picked!]: Date.now() }; setSore(next); saveSore(next); };
  const toggle = () => {
    setOpen(!open); setPicked(null);
    if (!open) requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  };
  return (
    <section ref={panel} className="recovery">
      <button className="fold row" aria-expanded={open} onClick={toggle}>
        <h2>Recovery</h2>
        <span className="quiet">{busy ? `${busy} of ${all.length} recovering` : 'All ready'}
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></span>
      </button>
      {open && <>
        <Figure heat={GROUPS.map((g) => all.find((r) => r.muscle === g)!.heat)} picked={picked} onPick={setPicked} />
        <div className="ready row" aria-live="polite">
          {shown ? <>
            <span>{shown.muscle}<br /><span className="quiet">{!shown.hoursLeft ? 'Ready' : `${shown.sore ? 'Sore, go easy until' : 'Ready'} ${when(shown.hoursLeft, now)}`}</span></span>
            <button className="outline" aria-pressed={shown.sore} onClick={mark}>{shown.sore ? 'Marked sore' : "I'm sore here"}</button>
          </> : <span className="quiet">Tap a muscle for details.<br /><span className="small">An estimate, not a measurement.</span></span>}
        </div>
      </>}
    </section>
  );
}

function Figure({ heat, picked, onPick }: { heat: number[]; picked: Muscle | null; onPick: (m: Muscle | null) => void }) {
  const host = useRef<HTMLDivElement>(null), figure = useRef<Body | null>(null), [works, setWorks] = useState(true);
  const tap = useRef<(m: Muscle | null) => void>(() => {});
  tap.current = (m) => onPick(m === picked ? null : m);
  useEffect(() => {
    const b = figure.current = body(host.current!, (m) => tap.current(m), () => setWorks(false));
    setWorks(!!b);
    return () => { b?.remove(); figure.current = null; };
  }, []);
  useEffect(() => figure.current?.set(heat.map((h, i) => shade(GROUPS[i], h)), picked ? GROUPS.indexOf(picked) : -1));
  // Choosing by name turns him so that the muscle can be seen. Shoulders, arms and legs show from every side.
  const choose = (m: Muscle) => { onPick(m === picked ? null : m); if (m !== picked && (m === 'Back' || m === 'Chest' || m === 'Core')) figure.current?.face(m === 'Back' ? 'back' : 'front'); };
  return <>
    <div ref={host} className="body" hidden={!works} />
    <div className="groups">{NAMES.map((m) => <button key={m} aria-pressed={m === picked} onClick={() => choose(m)}><i className="dot" style={{ background: RICH[m] }} />{m}</button>)}</div>
  </>;
}
