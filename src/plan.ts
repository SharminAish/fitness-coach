import { DAYS, LIBRARY, type DayKey, type Exercise, type Muscle } from './library';
import type { MoveName } from './motion';
import type { Score } from './amrap';

export type Mode = 'full' | 'short';
export type Feel = 'easy' | 'right' | 'hard';
export interface SetLog { move: MoveName; reps: number[]; target: number }
export interface WorkoutLog { startedAt: number; finishedAt: number; key: DayKey; mode: Mode; feel: Feel | null; muscles: Muscle[]; sets: SetLog[]; amrap?: Score; /** When it was corrected by hand, if ever. */ changed?: number }
export interface Day { index: number; long: string; date: number; today: boolean; key?: DayKey; log?: WorkoutLog; also?: string; extra?: boolean; movedFrom?: string; skipped?: boolean }

const ORDER: DayKey[] = ['mon', 'wed', 'fri'];
const SLOTS = [1, 3, 5]; // Monday, Wednesday, Friday. 0 is Sunday.
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);

/** Every exercise is done twice. Full does both sets before moving on; Quick goes through its three exercises, then starts again. */
export const SETS = 2;
export const inRounds = (mode: Mode) => mode === 'short';
/** Quick: 2 min warm-up, 6 sets of about 35 s, 5 rests of 45 s, 2 min stretch. */
export const MINUTES: Record<Mode, number> = { full: 25, short: 12 };
export const movesFor = (key: DayKey, mode: Mode): MoveName[] => (mode === 'full' || key === 'circuit' ? DAYS[key].moves : DAYS[key].moves.slice(0, 3));
export const musclesOf = (moves: MoveName[]): Muscle[] => [...new Set(moves.map((m) => LIBRARY[m].muscle))];
export const unit = (e: Exercise) => (e.seconds ? 'seconds' : 'reps') + (e.side ? ' each side' : '');
export const dose = (e: Exercise, mode: Mode, target = e.goal) => `${SETS} ${inRounds(mode) ? 'circuits' : 'sets'} of ${target}` + (e.seconds ? ' sec' : '') + (e.side ? ' each side' : '');

/**
 * For showing only: the same Quick Workout saved more than once in a day becomes one, with every circuit in it.
 * The saved workouts themselves are never changed.
 */
const sameQuick = (a: WorkoutLog, b: WorkoutLog) => a.mode === 'short' && b.mode === 'short' && a.key !== 'circuit' && a.key === b.key && new Date(a.finishedAt).toDateString() === new Date(b.finishedAt).toDateString();
export function combine(logs: WorkoutLog[]): WorkoutLog[] {
  const out: WorkoutLog[] = [];
  for (const l of logs) {
    const i = out.findIndex((x) => sameQuick(x, l));
    if (i < 0) { out.push(l); continue; }
    const a = out.splice(i, 1)[0], moves = [...new Set([...a.sets, ...l.sets].map((s) => s.move))];
    // The time between the two doesn't count, so the length is both lengths added up.
    out.push({ ...l, startedAt: l.startedAt - (a.finishedAt - a.startedAt), feel: l.feel ?? a.feel, muscles: musclesOf(moves),
      sets: moves.map((move) => { const s = [...a.sets, ...l.sets].filter((x) => x.move === move); return { move, target: s.at(-1)!.target, reps: s.flatMap((x) => x.reps) }; }) });
  }
  return out;
}
export const wholeCircuits = (l: WorkoutLog) => Math.min(...movesFor(l.key, 'short').map((m) => l.sets.find((s) => s.move === m)?.reps.length ?? 0));
/** The fewest circuits a day's Quick Workout can be corrected to. If it was saved more than once, each save keeps at least one. */
export const fewestCircuits = (logs: WorkoutLog[], shown: WorkoutLog) => {
  const before = logs.filter((x) => sameQuick(x, shown)).slice(0, -1);
  return 1 + Math.max(0, ...shown.sets.map((s) => before.reduce((n, l) => n + (l.sets.find((x) => x.move === s.move)?.reps.length ?? 0), 0)));
};
/** Corrects how many circuits a Quick Workout had. Added circuits repeat the last one's reps. Only that day's latest save changes. */
export function setCircuits(logs: WorkoutLog[], shown: WorkoutLog, n: number, now: number): WorkoutLog[] {
  const same = logs.filter((x) => sameQuick(x, shown)), last = same.at(-1);
  if (!last || n < fewestCircuits(logs, shown) || !wholeCircuits(shown)) return logs;
  const sets = shown.sets.map((s) => {
    const before = same.slice(0, -1).reduce((k, l) => k + (l.sets.find((x) => x.move === s.move)?.reps.length ?? 0), 0);
    return { ...s, reps: Array.from({ length: n - before }, (_, i) => s.reps[before + i] ?? s.reps.at(-1)!) };
  });
  return logs.map((l) => (l === last ? { ...l, sets, muscles: musclesOf(sets.map((s) => s.move)), changed: now } : l));
}
/** How many times the whole Quick Workout was done, or nothing for other workouts. */
export function circuitsDone(l: WorkoutLog): string | undefined {
  if (l.key === 'circuit' || l.mode !== 'short') return undefined;
  const n = wholeCircuits(l);
  return n ? `${n} circuit${n === 1 ? '' : 's'}` : 'Part of a circuit';
}

/** The three workouts, longest-waiting first. Used to suggest one for an extra workout on a rest day. */
export function queue(logs: WorkoutLog[]): DayKey[] {
  const last = (k: DayKey) => Math.max(0, ...logs.filter((l) => l.key === k).map((l) => l.finishedAt));
  return [...ORDER].sort((a, b) => last(a) - last(b) || ORDER.indexOf(a) - ORDER.indexOf(b));
}

/**
 * This week, Sunday to Saturday. Each workout has its own day. If it's missed it can be done the next day,
 * then it's skipped, and the other days never move. Friday's extra day is Saturday. Sunday stays free.
 * For a week that is over, pass its Sunday and over = true: nothing can still be done, so anything left was skipped.
 */
export function week(now: Date, logs: WorkoutLog[], over = false): Day[] {
  const today = over ? 8 : now.getDay(), sunday = addDays(now, -now.getDay());
  const on = NAMES.map((_, i) => logs.filter((l) => new Date(l.finishedAt).toDateString() === addDays(sunday, i).toDateString()));
  const circuit = (i: number) => on[i].some((l) => l.key === 'circuit');
  const days: Day[] = NAMES.map((long, index) => {
    const log = on[index].filter((l) => l.key !== 'circuit').at(-1) ?? on[index].at(-1);
    return { index, long, date: addDays(sunday, index).getDate(), today: index === today, log, key: log?.key,
      also: log && log.key !== 'circuit' && circuit(index) ? DAYS.circuit.title : undefined, extra: log?.key === 'circuit' };
  });
  SLOTS.forEach((slot, n) => {
    const key = ORDER[n];
    if (on.some((ls) => ls.some((l) => l.key === key))) return;
    // A circuit on the day itself, or on its extra day, counts as that workout. Any other circuit is a bonus.
    const instead = [slot, slot + 1].find(circuit);
    if (instead !== undefined) { days[instead].extra = false; return; }
    if (slot >= today) { if (!days[slot].log) days[slot].key = key; return; }
    // Days before the first ever workout were not missed.
    const started = logs.some((l) => l.finishedAt < addDays(sunday, slot).setHours(24, 0, 0, 0));
    if (slot === today - 1 && !days[today].log) Object.assign(days[today], { key, movedFrom: started ? NAMES[slot] : undefined });
    else if (started && !days[slot].log) Object.assign(days[slot], { key, skipped: true });
  });
  return days;
}

/** True if a workout was logged the day before, when a shorter one is easier on the joints. */
export const trainedYesterday = (now: Date, logs: WorkoutLog[]) => logs.some((l) => new Date(l.finishedAt).toDateString() === addDays(now, -1).toDateString());

/** The latest sets logged for one exercise. The circuit is left out, since it uses fewer reps. */
export function lastSets(logs: WorkoutLog[], move: MoveName): SetLog | undefined {
  return logs.filter((l) => l.key !== 'circuit').flatMap((l) => l.sets).filter((s) => s.move === move).at(-1);
}

/** What to aim for next: up a little after "too easy", down a little after "too hard", within safe limits. */
export function target(logs: WorkoutLog[], move: MoveName): number {
  const e = LIBRARY[move], log = logs.filter((l) => l.key !== 'circuit' && l.sets.some((s) => s.move === move)).at(-1);
  if (!log) return e.goal;
  const was = log.sets.find((s) => s.move === move)!, step = e.seconds ? 5 : 1;
  const next = log.feel === 'easy' ? Math.max(was.target, ...was.reps) + step : log.feel === 'hard' ? was.target - 2 * step : was.target;
  return Math.min(e.goal + 5 * step, Math.max(Math.ceil(e.goal / 2), next));
}
