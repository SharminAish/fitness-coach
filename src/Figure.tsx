import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, type LooseMove, type MoveName, type Part } from './motion';

const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** How many times the figure does the exercise before it stops. */
const PLAYS = 2;
const LINES: [Part, string, number][] = [['far', '#857b6c', 10], ['farArm', '#857b6c', 8], ['torso', '#e6dccb', 20], ['leg', '#e6dccb', 13]], FRONT: [Part, string, number][] = [['arm', '#b9ab95', 9], ['db', '#c4886a', 11]];

/** The colored box with the stick figure, which does the exercise twice and stops. A tap anywhere on it plays it again. It stays still if the phone's Reduce Motion setting is on. */
export function Stage({ move, label, stage, big }: { move: MoveName | LooseMove; label: string; stage: string; big?: boolean }) {
  const svg = useRef<SVGSVGElement>(null), [run, setRun] = useState(0), [done, setDone] = useState(false);
  const m = useMemo(() => motion(move), [move]), first = useMemo(() => m.at(0), [m]);
  useEffect(() => {
    if (still) return;
    setDone(false);
    // Drawn frame by frame: the browser's built-in SVG animation sometimes skipped the first repetition.
    const lines = [...svg.current!.querySelectorAll<SVGPolylineElement>('[data-part]')], head = svg.current!.querySelector('circle')!;
    let id = 0, from = 0;
    const draw = (t: number) => {
      from ||= run ? t - m.secs * 50 : t; // after a tap, move almost at once
      const reps = (t - from) / 1000 / m.secs, over = reps >= PLAYS, now = m.at(over ? 0 : reps % 1);
      for (const l of lines) l.setAttribute('points', now[l.dataset.part as Part]);
      head.setAttribute('cx', String(now.head[0])); head.setAttribute('cy', String(now.head[1]));
      if (over) setDone(true); else id = requestAnimationFrame(draw);
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [m, run]);
  const line = ([part, color, width]: [Part, string, number]) => first[part] && <polyline key={part} data-part={part} points={first[part]} stroke={color} strokeWidth={width} />;
  const [x, y, w, h] = m.box;
  return (
    <button className={big ? 'stage big' : 'stage'} style={{ backgroundColor: stage }} onClick={() => setRun(run + 1)} aria-label={`Show ${label} again`}>
      <svg ref={svg} className="figure" viewBox="0 -14 200 176" role="img" aria-label={`Figure doing: ${label}`}>
        {w > 0 && <rect x={x} y={y} width={w} height={h} rx="5" fill="#5a5243" />}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {LINES.map(line)}
          <circle cx={first.head[0]} cy={first.head[1]} r="11" fill="#e6dccb" />
          {FRONT.map(line)}
        </g>
      </svg>
      {!big && <span className="caption">{label}</span>}
      {done && <svg className="replay" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" /></svg>}
    </button>
  );
}
