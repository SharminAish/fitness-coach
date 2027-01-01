import { DAYS, LIBRARY } from './library';
import type { SetLog, WorkoutLog } from './plan';
import type { Choice, Score } from './amrap';
import { inOrder, isRun, type Run } from './runs';

// A backup is one plain text file with every saved workout and run, and the few choices the app remembers.
export interface Settings { mode?: 'full' | 'short'; minutes?: 10 | 15; circuit?: Choice; name?: string }
export interface Backup { savedAt: number; logs: WorkoutLog[]; runs: Run[]; settings: Settings; unreadable: number }
/** What the last copy held, so the app can tell what is in no copy yet. Copies made before the run log have no runs. */
export interface LastCopy { at: number; ids: number[]; runs?: number[] }
// This label stays as it is even though the app is called Workout: changing it would make the app refuse every earlier backup.
const APP = 'fitness-coach', VERSION = 1;
/** A first name as typed, or nothing if there isn't one. */
export const asName = (v: unknown): string | undefined => (typeof v === 'string' && v.trim().slice(0, 20).trim()) || undefined;
export const WEEK = 7 * 24 * 3_600_000;

/** Two saved workouts never end in the same millisecond, so the finish time names a workout. */
const id = (l: WorkoutLog) => l.finishedAt;
const num = (v: unknown, min = 0): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min;
const isSet = (s: any): s is SetLog => s && Object.hasOwn(LIBRARY, s.move) && num(s.target) && Array.isArray(s.reps) && s.reps.length > 0 && s.reps.every((r: unknown) => num(r));
const isScore = (a: any): a is Score => a && (a.minutes === 10 || a.minutes === 15) && num(a.seconds) && num(a.rounds) && (a.level === undefined || [0, 1, 2].includes(a.level));
const isChoice = (c: any): c is Choice => c && [0, 1, 2].includes(c.level) && num(c.since);
/** Checks every part of a saved workout, so a damaged file can't break the app. */
export const isLog = (l: any): l is WorkoutLog =>
  l && num(l.startedAt, 1) && num(l.finishedAt, l.startedAt) && l.finishedAt < 8e15 && Object.hasOwn(DAYS, l.key) && (l.mode === 'full' || l.mode === 'short') &&
  [null, 'easy', 'right', 'hard'].includes(l.feel) && Array.isArray(l.muscles) && (l.changed === undefined || num(l.changed, 1)) && Array.isArray(l.sets) && l.sets.every(isSet) &&
  (l.amrap === undefined || isScore(l.amrap)) && (l.sets.length > 0 || l.amrap !== undefined);

export const toFile = (logs: WorkoutLog[], runs: Run[], settings: Settings, now: number) => JSON.stringify({ app: APP, version: VERSION, savedAt: now, settings, logs, runs }, null, 1);

/** Reads a chosen file. Returns a sentence to show instead if it can't be used. */
export function readFile(text: string): Backup | string {
  let v: any;
  try { v = JSON.parse(text); } catch { v = null; }
  if (v?.app !== APP || !Array.isArray(v.logs) || !num(v.savedAt, 1) || v.savedAt > 8e15) return "That file isn't a backup from this app. Nothing was changed.";
  if (v.version !== VERSION) return 'That backup is from a newer version of the app. Close the app, open it again twice, then retry.';
  const s = v.settings ?? {}, logs = v.logs.filter(isLog), all = Array.isArray(v.runs) ? v.runs : [], runs = all.filter(isRun);
  return { savedAt: v.savedAt, logs, runs, unreadable: v.logs.length - logs.length + all.length - runs.length, settings: {
    mode: s.mode === 'full' || s.mode === 'short' ? s.mode : undefined, minutes: s.minutes === 10 || s.minutes === 15 ? s.minutes : undefined, circuit: isChoice(s.circuit) ? s.circuit : undefined, name: asName(s.name) } };
}

/** Adds the workouts that are missing. Whatever is already on the phone stays exactly as it is. */
export function merge(mine: WorkoutLog[], theirs: WorkoutLog[]): WorkoutLog[] {
  const have = new Set(mine.map(id)), add = theirs.filter((l) => !have.has(id(l)) && have.add(id(l)));
  return [...mine, ...add].sort((a, b) => id(a) - id(b));
}

export const mergeRuns = (mine: Run[], theirs: Run[]) => { const have = new Set(mine.map((r) => r.id)); return inOrder([...mine, ...theirs.filter((r) => !have.has(r.id) && have.add(r.id))]); };

// Workouts and runs are known here by when they last changed, so a corrected one counts as not copied yet.
const stamp = (l: WorkoutLog) => l.changed ?? l.finishedAt;
export const copyOf = (logs: WorkoutLog[], runs: Run[], at: number, before?: LastCopy | null): LastCopy => ({ at: Math.max(at, before?.at ?? 0),
  ids: [...new Set([...(before?.ids ?? []), ...logs.map(stamp)])], runs: [...new Set([...(before?.runs ?? []), ...runs.map((r) => r.changed)])] });
export const notCopied = (logs: WorkoutLog[], last: LastCopy | null) => logs.filter((l) => !last?.ids.includes(stamp(l)));
export const runsNotCopied = (runs: Run[], last: LastCopy | null) => runs.filter((r) => !last?.runs?.includes(r.changed));
/** At most one reminder a week, and only when something is in no copy. */
export const remind = (logs: WorkoutLog[], runs: Run[], last: LastCopy | null, dismissedAt: number, now: number) => notCopied(logs, last).length + runsNotCopied(runs, last).length > 0 && now - Math.max(last?.at ?? 0, dismissedAt) >= WEEK;
