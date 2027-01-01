import { LIBRARY, type Muscle } from './library';
import type { MoveName } from './motion';
import { combine, type Feel, type WorkoutLog } from './plan';
import { dateOf, dayOf, type Run } from './runs';

// An estimate, not a measurement. Research gives rough ranges, not a formula: a 2024 review (PMC11057610) suggests 48-72 h for the
// lower body and about 24 h or less for the upper body, effort near the limit slows recovery for a day or so (Refalo 2023), and people
// differ a lot. Every number below is a starting guess within that.
// Legs use the low end because two 15 lb dumbbells are a light load; upper body is rounded up for a beginner.
export const HOURS: Record<Muscle, number> = { Legs: 48, Chest: 36, Back: 36, Shoulders: 36, Arms: 36, Core: 24 };
const EFFORT: Record<Feel, number> = { easy: 0.85, right: 1, hard: 1.25 };
/** Muscles that help in an exercise. Their sets count half. */
const HELPERS: Partial<Record<MoveName, Muscle[]>> = {
  pushup: ['Shoulders', 'Arms'], handlepushup: ['Shoulders', 'Arms'], floorpress: ['Shoulders', 'Arms'], press: ['Arms'], row: ['Arms'], bentrow: ['Arms'], pullover: ['Chest']
};
const HOUR = 3_600_000, SORE_HOURS = 24;

/** When each muscle was last marked sore. Soreness is a poor measure of recovery but a good reason to go easy, so it counts for one day. */
export type Sore = Partial<Record<Muscle, number>>;
/** heat is how strong the color is: 1 just worked, 0 ready. */
export interface Recovery { muscle: Muscle; hoursLeft: number; heat: number; sore: boolean }
interface Work { muscle: Muscle; end: number; hours: number; heat: number }

function fromLog(l: WorkoutLog): Work[] {
  const sets: Partial<Record<Muscle, number>> = {};
  const add = (m: Muscle, n: number) => { sets[m] = (sets[m] ?? 0) + n; };
  for (const s of l.sets) {
    // A circuit's rounds have about half the reps of a normal set.
    const n = s.reps.filter((r) => r > 0).length * (l.key === 'circuit' ? 0.5 : 1);
    add(LIBRARY[s.move].muscle, n);
    for (const m of HELPERS[s.move] ?? []) add(m, n / 2);
  }
  return (Object.entries(sets) as [Muscle, number][]).filter(([, n]) => n > 0).map(([muscle, n]) =>
    ({ muscle, end: l.finishedAt, hours: HOURS[muscle] * Math.min(1.3, Math.max(0.7, 0.6 + 0.1 * n)) * EFFORT[l.feel ?? 'right'], heat: Math.min(1, n / 2) }));
}
/** A longer run colors the legs more, and for longer. Runs are saved with a day but no time, so one typed in that day counts from then, and an older one from noon. */
function fromRun(r: Run): Work {
  const minutes = r.secs / 60;
  return { muscle: 'Legs', end: dayOf(new Date(r.id)) === r.day ? r.id : dateOf(r.day).getTime(), hours: Math.min(48, 12 + minutes / 2), heat: Math.min(1, 0.25 + minutes / 50) };
}

export function recovery(logs: WorkoutLog[], runs: Run[], sore: Sore, now: number): Recovery[] {
  const recent = (t: number) => now - t < 5 * 24 * HOUR;
  const work = [...combine(logs.filter((l) => recent(l.finishedAt))).flatMap(fromLog), ...runs.map(fromRun).filter((w) => recent(w.end))];
  return (Object.keys(HOURS) as Muscle[]).map((muscle) => {
    let hoursLeft = 0, heat = 0;
    for (const w of work) if (w.muscle === muscle) {
      const left = w.hours - Math.max(0, now - w.end) / HOUR;
      if (left > 0) { hoursLeft = Math.max(hoursLeft, left); heat = Math.max(heat, (left / w.hours) * w.heat); }
    }
    const aches = SORE_HOURS - Math.max(0, now - (sore[muscle] ?? -Infinity)) / HOUR, isSore = aches > 0;
    return isSore ? { muscle, hoursLeft: Math.max(hoursLeft, aches), heat: Math.max(heat, 0.6), sore: true } : { muscle, hoursLeft, heat, sore: false };
  });
}

/** "tonight", "tomorrow evening" or "Sunday morning": as exact as an estimate should sound. Before 5 AM still belongs to the night before. */
export function when(hoursLeft: number, now: number): string {
  const early = (t: number) => new Date(t - 5 * HOUR), from = early(now), to = early(now + hoursLeft * HOUR), h = to.getHours() + 5;
  const part = h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night';
  const noon = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime(), days = Math.round((noon(to) - noon(from)) / (24 * HOUR));
  return days < 1 ? (part === 'night' ? 'tonight' : `this ${part}`) : `${days === 1 ? 'tomorrow' : to.toLocaleDateString('en-US', { weekday: 'long' })} ${part}`;
}
