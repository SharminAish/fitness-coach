import type { Muscle } from './library';
import type { WorkoutLog } from './plan';

// Starting estimates in hours, not measurements. A 2024 review (Sousa et al., J Hum Kinet)
// suggests 48-72 h for the lower body and about 24 h or less for the upper body.
// Legs use the low end because two 15 lb dumbbells are a light load; upper body is rounded up for a beginner.
export const HOURS: Record<Muscle, number> = { Legs: 48, Chest: 36, Back: 36, Shoulders: 36, Arms: 36, Core: 24 };

export interface Recovery { muscle: Muscle; percent: number; hoursLeft: number }

export function recovery(logs: WorkoutLog[], now: number): Recovery[] {
  return (Object.keys(HOURS) as Muscle[]).map((muscle) => {
    const last = Math.max(-Infinity, ...logs.filter((l) => l.muscles.includes(muscle)).map((l) => l.finishedAt));
    const hours = Math.max(0, (now - last) / 3_600_000), need = HOURS[muscle];
    return { muscle, percent: Math.min(100, Math.floor((hours / need) * 100)), hoursLeft: Math.max(0, Math.ceil(need - hours)) };
  });
}
