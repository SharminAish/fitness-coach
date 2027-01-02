import { DAYS, LIBRARY, ORANGE, TONES, type DayKey } from './library';
import type { MoveName } from './motion';
import { week, type WorkoutLog } from './plan';
import { dayOf, type Run } from './runs';

export interface Cell { date: number; logs: WorkoutLog[]; runs: Run[]; tone?: string; missed?: DayKey; today: boolean; later: boolean }
export interface Month { blanks: number; cells: Cell[]; done: number; planned: number; extra: number; circuits: number }
/** A workout's own color: halfway between its two muscle groups' shades. AMRAP has its own. */
export const toneOf = (key: DayKey) => {
  if (key === 'circuit') return ORANGE;
  const [a, b] = DAYS[key].focus.map((m) => TONES[m].tone);
  return '#' + [1, 3, 5].map((i) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('');
};

/** One month of the calendar. Missed days follow the same rules as the week on Home. */
export function month(year: number, m: number, logs: WorkoutLog[], now: Date, runs: Run[] = []): Month {
  const count = new Date(year, m + 1, 0).getDate(), blanks = new Date(year, m, 1).getDay(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const thisSunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay()).getTime();
  const out: Month = { blanks, cells: [], done: 0, planned: 0, extra: 0, circuits: 0 };
  for (let sunday = 1 - blanks; sunday <= count; sunday += 7) {
    const start = new Date(year, m, sunday), t = start.getTime(), future = t > thisSunday;
    const days = future ? [] : week(t === thisSunday ? now : new Date(year, m, sunday, 12), logs, t < thisSunday), seen = new Set<DayKey>();
    for (let i = 0; i < 7; i++) {
      const d = new Date(year, m, sunday + i), on = future ? [] : logs.filter((l) => new Date(l.finishedAt).toDateString() === d.toDateString()), day = days[i];
      // A workout counts toward the plan once a week. A circuit counts only where it stood in for one.
      const counted = on.filter((l) => (l.key === 'circuit' ? day.log === l && !day.extra : !seen.has(l.key) && seen.add(l.key)));
      if (d.getMonth() !== m) continue;
      const missed = day?.skipped ? day.key : undefined;
      const bonus = on.filter((l) => !counted.includes(l));
      out.done += counted.length; out.planned += counted.length + (missed ? 1 : 0);
      out.extra += bonus.length; out.circuits += bonus.filter((l) => l.key === 'circuit').length;
      out.cells.push({ date: d.getDate(), logs: on, runs: runs.filter((r) => r.day === dayOf(d)), tone: day?.log && toneOf(day.log.key), missed, today: d.getTime() === today, later: d.getTime() > today });
    }
  }
  return out;
}

export interface Progress { move: MoveName; points: { at: number; best: number }[] }
/** The best set of each exercise over time. Full and Quick workouts compare fairly, however many sets each has. Circuits are left out, since their reps are fixed. */
export function progress(logs: WorkoutLog[]): Progress[] {
  const all = new Map<MoveName, Progress['points']>();
  for (const l of logs) if (l.key !== 'circuit') for (const s of l.sets) {
    if (!(s.move in LIBRARY) || !s.reps.length) continue;
    all.set(s.move, [...(all.get(s.move) ?? []), { at: l.finishedAt, best: Math.max(...s.reps) }]);
  }
  return [...all].map(([move, points]) => ({ move, points })).filter((p) => p.points.length > 1).sort((a, b) => b.points.length - a.points.length);
}
