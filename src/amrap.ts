import { DAYS } from './library';
import type { SetLog, WorkoutLog } from './plan';

// The circuit: as many full circuits as you can before the clock runs out.
export type Minutes = 10 | 15;
/** seconds: how long the clock really ran. Older logs have no level (they used the first one) and may hold unused extra reps. */
export interface Score { minutes: Minutes; seconds: number; rounds: number; level?: number; extra?: number }
export const BREAK = 15_000;
export const MOVES = DAYS.circuit.moves;

// Halos are 10 (5 each way) and everything else is 5. Only push-ups grow, in small steps toward 10.
const LEVELS = [{ halo: 10, pushup: 5 }, { halo: 10, pushup: 8 }, { halo: 10, pushup: 10 }];
export const repsOf = (i: number, level = 0) => (LEVELS[level] as Record<string, number>)[MOVES[i]] ?? 5;
export const repsText = (i: number, level = 0) => (MOVES[i] === 'halo' ? `${repsOf(i, level) / 2} each way` : `${repsOf(i, level)} reps`);
export const repsLabel = (level = 0) => `${LEVELS[level].pushup} push-ups`;

const count = (n: number) => (n ? `${n} circuit${n === 1 ? '' : 's'}` : 'Part of a circuit');
export const describe = (s: Score) => count(s.rounds);
export const describeLog = (l: WorkoutLog) => count(l.amrap ? l.amrap.rounds : Math.min(...l.sets.map((x) => x.reps.length)));
export const isFull = (s: Score) => s.seconds >= s.minutes * 60;

/** The latest circuit with the same clock and reps, the only fair comparison. */
export const lastLike = (logs: WorkoutLog[], minutes: Minutes, level: number) =>
  logs.flatMap((l) => (l.amrap && l.amrap.minutes === minutes && (l.amrap.level ?? 0) === level && isFull(l.amrap) ? [l.amrap] : [])).at(-1);

/** The reps in use, and when they were last chosen, so an answer isn't asked for again straight away. */
export interface Choice { level: number; since: number }
// A steady pace of about three minutes a circuit reaches these without rushing.
const READY: Record<Minutes, number> = { 10: 4, 15: 5 };
/** Suggests more reps after two good circuits in a row, or fewer after one that felt too hard. Null means stay. */
export function suggest(logs: WorkoutLog[], { level, since }: Choice): number | null {
  const recent = logs.filter((l) => l.amrap && l.finishedAt > since && (l.amrap.level ?? 0) === level), last = recent.at(-1);
  if (last?.feel === 'hard') return level > 0 ? level - 1 : null;
  const good = recent.slice(-2).filter((l) => l.feel !== 'hard' && l.amrap!.rounds >= READY[l.amrap!.minutes]);
  return good.length === 2 && level + 1 < LEVELS.length ? level + 1 : null;
}
/** Reps of each exercise, so recovery and the day's list know what was done. */
export const toSets = (s: Score): SetLog[] =>
  s.rounds ? MOVES.map((move, i) => ({ move, target: repsOf(i, s.level), reps: Array<number>(s.rounds).fill(repsOf(i, s.level)) })) : [];
