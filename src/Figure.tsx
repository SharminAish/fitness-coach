import { useEffect, useMemo, useRef, useState } from 'react';
import { frames, type LooseMove, type MoveName } from './motion';

const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** How many times the figure does the exercise before it stops. */
const PLAYS = 2;

/** The stick figure. Stage starts it. It stays still if the phone's Reduce Motion setting is on. */
function Figure({ move, label }: { move: MoveName | LooseMove; label: string }) {
  const f = useMemo(() => frames(move), [move]);
  const loop = (attributeName: string, values: string) => !still && <animate attributeName={attributeName} dur={f.dur} begin="indefinite" repeatCount={PLAYS} values={values} />;
  const line = (k: 'far' | 'farArm' | 'torso' | 'leg' | 'arm' | 'db', color: string, width: number) =>
    f[k].all && <polyline points={f[k].first} stroke={color} strokeWidth={width}>{loop('points', f[k].all)}</polyline>;
  const [x, y, w, h] = f.box;
  return (
    <svg className="figure" viewBox="0 -14 200 176" role="img" aria-label={label}>
      {w > 0 && <rect x={x} y={y} width={w} height={h} rx="5" fill="#5a5243" />}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {line('far', '#857b6c', 10)}{line('farArm', '#857b6c', 8)}{line('torso', '#e6dccb', 20)}{line('leg', '#e6dccb', 13)}
        <circle cx={f.hx.first} cy={f.hy.first} r="11" fill="#e6dccb">{loop('cx', f.hx.all)}{loop('cy', f.hy.all)}</circle>
        {line('arm', '#b9ab95', 9)}{line('db', '#c4886a', 11)}
      </g>
    </svg>
  );
}

/** The colored box with the figure. A tap anywhere on it plays the exercise again. */
export function Stage({ move, label, stage, big }: { move: MoveName | LooseMove; label: string; stage: string; big?: boolean }) {
  const box = useRef<HTMLButtonElement>(null), [run, setRun] = useState(0), [done, setDone] = useState(false);
  useEffect(() => {
    setDone(false);
    let id = 0;
    const start = () => {
      box.current?.querySelectorAll('animate').forEach((a) => a.beginElement());
      id = window.setTimeout(() => setDone(true), parseFloat(frames(move).dur) * PLAYS * 1000);
    };
    // Browsers can skip the first rep if it starts before the page has finished loading.
    if (document.readyState === 'complete') start(); else addEventListener('load', start);
    return () => { clearTimeout(id); removeEventListener('load', start); };
  }, [move, run]);
  return (
    <button ref={box} className={big ? 'stage big' : 'stage'} style={{ backgroundColor: stage }} onClick={() => setRun(run + 1)} aria-label={`Show ${label} again`}>
      <Figure move={move} label={`Figure doing: ${label}`} />
      {!big && <span className="caption">{label}</span>}
      {done && <svg className="replay" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" /></svg>}
    </button>
  );
}
