import { DAYS, TONES, type Muscle } from './library';
import { movesFor, type Mode, type WorkoutLog } from './plan';
import type { Choice, Minutes } from './amrap';
import type { Sore } from './recovery';
import type { Session } from './session';
import { asName, type LastCopy, type Settings } from './copies';
import { isRun, type Draft, type Run } from './runs';

// Everything stays on this device. Storage can be blocked or damaged, so every read has a safe fallback.
function read(key: string): any {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
}
function write(key: string, value: unknown): boolean {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
export const loadMode = (): Mode => (read('coach.mode') === 'short' ? 'short' : 'full');
export const loadMinutes = (): Minutes => (read('coach.minutes') === 15 ? 15 : 10);
export const saveMinutes = (m: Minutes) => write('coach.minutes', m);
export function loadChoice(): Choice {
  const v = read('coach.circuit');
  return v && [0, 1, 2].includes(v.level) && typeof v.since === 'number' ? v : { level: 0, since: 0 };
}
export const saveChoice = (c: Choice) => write('coach.circuit', c);
export const saveMode = (mode: Mode) => write('coach.mode', mode);
export function loadLogs(): WorkoutLog[] {
  const v = read('coach.logs');
  return Array.isArray(v) ? v.filter((l) => l && typeof l.finishedAt === 'number' && l.key in DAYS && Array.isArray(l.muscles) && Array.isArray(l.sets)) : [];
}
export const saveLogs = (logs: WorkoutLog[]) => write('coach.logs', logs);
export function loadSession(): Session | null {
  const v = read('coach.session');
  const n = v && v.key in DAYS && movesFor(v.key, v.mode).length;
  return n && v.sets?.length === n && v.targets?.length === n && typeof v.activeAt === 'number' && typeof v.phase === 'string' && (v.key !== 'circuit' || v.amrap) ? { ...v, phase: v.phase === 'score' ? 'amrap' : v.phase } : null;
}
export const saveSession = (s: Session | null) => write('coach.session', s);

export function loadCopy(): LastCopy | null {
  const v = read('coach.copy');
  return v && typeof v.at === 'number' && Array.isArray(v.ids) ? v : null;
}
export const saveCopy = (c: LastCopy) => write('coach.copy', c);
export const loadDismissed = (): number => Number(read('coach.copyLater')) || 0;
export const saveDismissed = (t: number) => write('coach.copyLater', t);
/** The name in Home's greeting. Typed on the phone and never part of the app itself, because the code is public. */
export const loadName = () => asName(read('coach.name'));
export const saveName = (name?: string) => write('coach.name', name ?? null);
/** Only the choices that were really made. */
export const loadSettings = (): Settings => ({ mode: read('coach.mode') ?? undefined, minutes: read('coach.minutes') ?? undefined, circuit: read('coach.circuit') ?? undefined, name: loadName() });
export function addSettings(s: Settings) {
  const mine = loadSettings();
  if (s.mode && !mine.mode) saveMode(s.mode);
  if (s.minutes && !mine.minutes) saveMinutes(s.minutes);
  if (s.circuit && !mine.circuit) saveChoice(s.circuit);
  if (s.name && !mine.name) saveName(s.name);
}

export function loadRuns(): Run[] { const v = read('coach.runs'); return Array.isArray(v) ? v.filter(isRun) : []; }
export const saveRuns = (r: Run[]) => write('coach.runs', r);
/** A half-typed run is kept, so closing the window by accident loses nothing. */
export function loadDraft(): Draft | null { const v = read('coach.runDraft'); return v && ['day', 'time', 'dist', 'bpm'].every((k) => typeof v[k] === 'string') ? { day: v.day, time: v.time, dist: v.dist, bpm: v.bpm } : null; }
export const saveDraft = (d: Draft | null) => write('coach.runDraft', d);

/** Muscles marked sore, which only matters for a day, so it isn't part of a backup. */
export function loadSore(): Sore { const v = read('coach.sore'); return v && typeof v === 'object' ? Object.fromEntries((Object.keys(TONES) as Muscle[]).filter((m) => typeof v[m] === 'number').map((m) => [m, v[m]])) : {}; }
export const saveSore = (s: Sore) => write('coach.sore', Object.keys(s).length ? s : null);
