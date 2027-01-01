import { useEffect, useMemo, useRef } from 'react';
import { frames, type LooseMove, type MoveName } from './motion';

const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** How many times the figure does the exercise in a workout before it stops. */
export const PLAYS = 2;

/** The stick figure. It loops, or with a run number it plays twice each time that number changes. It stays still if the phone's Reduce Motion setting is on. */
export function Figure({ move, label, run }: { move: MoveName | LooseMove; label: string; run?: number }) {
  const svg = useRef<SVGSVGElement>(null), timing = run === undefined ? { repeatCount: 'indefinite' } : { begin: 'indefinite', repeatCount: PLAYS };
  useEffect(() => { if (run !== undefined) svg.current?.querySelectorAll('animate').forEach((a) => a.beginElement()); }, [move, run]);
  const f = useMemo(() => frames(move), [move]);
  const loop = (attributeName: string, values: string) => !still && <animate attributeName={attributeName} dur={f.dur} {...timing} values={values} />;
  const line = (k: 'far' | 'farArm' | 'torso' | 'leg' | 'arm' | 'db', color: string, width: number) =>
    f[k].all && <polyline points={f[k].first} stroke={color} strokeWidth={width}>{loop('points', f[k].all)}</polyline>;
  const [x, y, w, h] = f.box;
  return (
    <svg ref={svg} className="figure" viewBox="0 -14 200 176" role="img" aria-label={label}>
      {w > 0 && <rect x={x} y={y} width={w} height={h} rx="5" fill="#5a5243" />}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {line('far', '#857b6c', 10)}{line('farArm', '#857b6c', 8)}{line('torso', '#e6dccb', 20)}{line('leg', '#e6dccb', 13)}
        <circle cx={f.hx.first} cy={f.hy.first} r="11" fill="#e6dccb">{loop('cx', f.hx.all)}{loop('cy', f.hy.all)}</circle>
        {line('arm', '#b9ab95', 9)}{line('db', '#c4886a', 11)}
      </g>
    </svg>
  );
}
