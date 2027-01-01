import type { DayKey } from './library';
import { inRounds, movesFor, musclesOf, SETS, target, type Feel, type Mode, type WorkoutLog } from './plan';
import { LOOSE } from './warmup';
import { BREAK, toSets, type Minutes, type Score } from './amrap';

// A workout in progress. It is plain data, saved after every step, so closing the app loses nothing.
export type Phase = 'warm' | 'work' | 'hold' | 'rest' | 'amrap' | 'stretch' | 'summary';
export interface Session {
  key: DayKey; mode: Mode; startedAt: number; activeAt: number; phase: Phase;
  step: number;            // which warm-up or stretch move
  targets: number[]; sets: number[][]; reps: number;
  endAt: number | null;    // when the running timer ends, in real clock time
  left: number;            // milliseconds left while paused
  total: number; feel: Feel | null;
  amrap?: Score & { breakEnd: number | null }; // only in the circuit
}
export const REST = 45_000;

const timer = (ms: number, now: number) => ({ endAt: now + ms, left: ms, total: ms });
const noTimer = { endAt: null, left: 0, total: 0 };
const loose = (s: Session) => LOOSE[s.phase === 'stretch' ? 'stretch' : 'warm'][s.mode];

export function begin(key: DayKey, mode: Mode, logs: WorkoutLog[], now: number, minutes: Minutes = 10, level = 0): Session {
  const targets = movesFor(key, mode).map((m) => target(logs, m));
  const amrap = key === 'circuit' ? { minutes, level, seconds: 0, rounds: 0, breakEnd: null } : undefined;
  return { key, mode, startedAt: now, activeAt: now, phase: 'warm', step: 0, targets, sets: targets.map(() => []), reps: targets[0], feel: null, amrap, ...timer(LOOSE.warm[mode].seconds * 1000, now) };
}

/** The next set to do, or null when all are logged. */
export function position(s: Session): { i: number; set: number } | null {
  const fewest = Math.min(...s.sets.map((x) => x.length));
  const i = s.sets.findIndex((x) => (inRounds(s.mode) ? x.length === fewest && fewest < SETS : x.length < SETS));
  return i < 0 || s.amrap ? null : { i, set: s.sets[i].length };
}
export const setsDone = (s: Session) => s.sets.reduce((n, x) => n + x.length, 0);
/** False while there is nothing worth saving, so ending the workout can just go back to Home. */
export const started = (s: Session) => (s.amrap ? s.amrap.rounds > 0 || s.phase === 'stretch' || (s.phase === 'amrap' && (s.endAt !== null || s.left < s.total)) : setsDone(s) > 0);
export const remaining = (s: Session, now: number) => (s.endAt === null ? s.left : Math.max(0, s.endAt - now));

const toWork = (s: Session): Session => {
  // The clock waits for a tap, so there is time to set up.
  if (s.amrap) return { ...s, phase: 'amrap', endAt: null, left: s.amrap.minutes * 60_000, total: s.amrap.minutes * 60_000 };
  const at = position(s);
  return at ? { ...s, ...noTimer, phase: 'work', reps: s.targets[at.i] } : { ...s, phase: 'stretch', step: 0 };
};
const toStretch = (s: Session, now: number): Session => ({ ...s, phase: 'stretch', step: 0, ...timer(LOOSE.stretch[s.mode].seconds * 1000, now) });

export type Action =
  | { type: 'reps'; by: number } | { type: 'log' } | { type: 'hold' } | { type: 'stopHold' } | { type: 'undo' }
  | { type: 'addRest' } | { type: 'pause' } | { type: 'next' } | { type: 'skipAll' } | { type: 'tick' }
  | { type: 'round' } | { type: 'undoRound' } | { type: 'skipBreak' }
  | { type: 'end' } | { type: 'resume' } | { type: 'feel'; feel: Feel };

function logSet(s: Session, reps: number, now: number): Session {
  const at = position(s);
  if (!at) return s;
  const sets = s.sets.map((x, k) => (k === at.i ? [...x, reps] : x)), next = { ...s, sets };
  return position(next) ? { ...next, phase: 'rest', ...timer(REST, now) } : toStretch(next, now);
}

/** Stops the clock and notes how long it ran. The time left is kept, so an early stop can be undone. */
const stopClock = (s: Session, now: number): Session => {
  const left = remaining(s, now);
  return { ...s, endAt: null, left, amrap: { ...s.amrap!, breakEnd: null, seconds: Math.round((s.total - left) / 1000) } };
};

function step(s: Session, a: Action, now: number): Session {
  switch (a.type) {
    case 'reps': return { ...s, reps: Math.max(0, s.reps + a.by) };
    case 'log': return s.phase === 'work' ? logSet(s, s.reps, now) : s;
    case 'hold': return { ...s, phase: 'hold', ...timer(s.reps * 1000, now) };
    case 'stopHold': {
      const held = Math.round((s.total - remaining(s, now)) / 1000);
      return s.phase !== 'hold' ? s : held ? logSet(s, held, now) : toWork(s);
    }
    case 'undo': {
      const most = inRounds(s.mode) ? Math.max(1, ...s.sets.map((x) => x.length)) : 1, i = s.sets.map((x) => x.length >= most).lastIndexOf(true);
      if (i < 0) return s;
      const reps = s.sets[i].at(-1)!;
      return { ...s, ...noTimer, phase: 'work', sets: s.sets.map((x, k) => (k === i ? x.slice(0, -1) : x)), reps };
    }
    case 'addRest': return { ...s, endAt: s.endAt && s.endAt + 15_000, left: s.left + 15_000, total: Math.max(s.total, remaining(s, now) + 15_000) };
    case 'pause':
      if (s.amrap) s = { ...s, amrap: { ...s.amrap, breakEnd: null } };
      return s.endAt === null ? { ...s, endAt: now + s.left } : { ...s, endAt: null, left: remaining(s, now) };
    case 'next':
      if (s.phase === 'rest') return toWork(s);
      if (s.phase === 'amrap') return toStretch(s, now);
      if (s.phase !== 'warm' && s.phase !== 'stretch') return s;
      if (s.step + 1 < loose(s).moves.length) return { ...s, step: s.step + 1, ...timer(loose(s).seconds * 1000, now) };
      return s.phase === 'warm' ? toWork(s) : { ...s, ...noTimer, phase: 'summary' };
    case 'skipAll': return s.phase === 'warm' ? toWork(s) : { ...s, ...noTimer, phase: 'summary' };
    case 'tick':
      if (s.endAt === null || now < s.endAt) return s;
      // Time is up, but the screen stays so the circuit under way can be finished.
      if (s.phase === 'amrap') return stopClock(s, now);
      return s.phase === 'hold' ? logSet(s, Math.round(s.total / 1000), now) : step(s, { type: 'next' }, now);
    // The clock keeps running through the short break after a round.
    case 'round': {
      if (!s.amrap || s.phase !== 'amrap') return s;
      const amrap = { ...s.amrap, rounds: s.amrap.rounds + 1 };
      if (s.endAt === null) return s.left ? s : toStretch({ ...s, amrap }, now); // finished after time was up
      return { ...s, amrap: { ...amrap, breakEnd: s.endAt - now > BREAK ? now + BREAK : null } };
    }
    case 'undoRound': return s.amrap?.rounds ? { ...s, amrap: { ...s.amrap, rounds: s.amrap.rounds - 1, breakEnd: null } } : s;
    case 'skipBreak': return s.amrap ? { ...s, amrap: { ...s.amrap, breakEnd: null } } : s;
    case 'end': return s.phase === 'amrap' ? { ...stopClock(s, now), phase: 'summary' } : { ...s, ...noTimer, phase: 'summary' };
    case 'resume': return s.amrap ? { ...s, phase: 'amrap' } : position(s) ? toWork(s) : toStretch(s, now);
    case 'feel': return { ...s, feel: a.feel };
  }
}
/** Applies one action. The time of the last real step is kept, so a forgotten workout gets a sensible length. */
export function reduce(s: Session, a: Action, now: number): Session {
  const next = step(s, a, now);
  return next === s || s.phase === 'summary' && a.type === 'feel' ? next : { ...next, activeAt: a.type === 'tick' ? s.endAt! : now }; // a timer that ran out while the app was closed ended back then
}

/** On reopening after three hours: keep any logged sets for review, or drop an empty workout. */
export function reopen(s: Session | null, now: number): Session | null {
  if (!s || now - s.activeAt < 3 * 3_600_000) return s;
  if (s.phase === 'amrap') s = stopClock(s, now);
  return (s.amrap ? s.amrap.rounds : setsDone(s)) ? { ...s, ...noTimer, phase: 'summary' } : null;
}

export function toLog(s: Session): WorkoutLog {
  const { breakEnd: _, ...score } = s.amrap ?? { breakEnd: null };
  const amrap = s.amrap && (score as Score);
  const sets = amrap ? toSets(amrap) : movesFor(s.key, s.mode).map((move, i) => ({ move, reps: s.sets[i], target: s.targets[i] })).filter((x) => x.reps.some((r) => r > 0));
  return { startedAt: s.startedAt, finishedAt: s.activeAt, key: s.key, mode: s.mode, feel: s.feel, muscles: musclesOf(sets.map((x) => x.move)), sets, ...(amrap && { amrap }) };
}
