// Runs are typed in by hand from the Watch. Distance is kept in hundredths of a mile, so nothing is lost to rounding.
export interface Run { id: number; changed: number; day: string; secs: number; dist: number; bpm: number | null; whole: boolean }
/** What is typed so far. Time and distance are only digits; the colon and dot are added for showing. */
export interface Draft { day: string; time: string; dist: string; bpm: string; whole: boolean }

const two = (n: number) => String(n).padStart(2, '0');
export const dayOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const dateOf = (day: string) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12); };

/** Keeps only the digits, so typing or deleting at the end shifts everything along. Extra digits are ignored. */
export const digits = (typed: string, before: string, max: number) => { const d = typed.replace(/\D/g, '').replace(/^0+/, ''); return d.length > max ? before : d; };
const split = (d: string, mark: string) => { const p = d.padStart(3, '0'); return d && p.slice(0, -2) + mark + p.slice(-2); };
export const showTime = (d: string) => split(d, ':');
export const showDist = (d: string) => split(d, '.');

export const miles = (r: Pick<Run, 'dist'>) => (r.dist / 100).toFixed(2);
export const length = (secs: number) => `${Math.floor(secs / 60)}:${two(secs % 60)}`;
/** Minutes and seconds for one mile. */
export const pace = (secs: number, dist: number) => length(Math.round((secs * 100) / dist));
const secsOf = (d: string) => Number(d.slice(0, -2)) * 60 + Number(d.slice(-2));

export const blank = (now: Date): Draft => ({ day: dayOf(now), time: '', dist: '', bpm: '', whole: true });
export const toDraft = (r: Run): Draft => ({ day: r.day, time: `${Math.floor(r.secs / 60)}${two(r.secs % 60)}`.replace(/^0+/, ''), dist: String(r.dist), bpm: r.bpm ? String(r.bpm) : '', whole: r.whole });
export const paceOf = (d: Draft) => (d.time && Number(d.time.slice(-2)) < 60 && d.dist ? pace(secsOf(d.time), Number(d.dist)) : null);

/** What needs fixing before this can be saved, in the order of the screen. */
export function problem(d: Draft, now: Date): string | null {
  if (d.day > dayOf(now)) return "That day hasn't happened yet.";
  if (!d.time) return 'Add your time.';
  if (Number(d.time.slice(-2)) > 59) return 'Seconds only go up to 59.';
  if (!d.dist) return 'Add your distance.';
  if (d.bpm && (Number(d.bpm) < 30 || Number(d.bpm) > 240)) return 'Check the heart rate.';
  return null;
}
export const toRun = (d: Draft, now: number, id = now): Run => ({ id, changed: now, day: d.day, secs: secsOf(d.time), dist: Number(d.dist), bpm: d.bpm ? Number(d.bpm) : null, whole: d.whole });

const int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
export const isRun = (r: any): r is Run => r && int(r.id, 1, 8e15) && int(r.changed, 1, 8e15) && typeof r.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.day) && dayOf(dateOf(r.day)) === r.day &&
  int(r.secs, 1, 60_000) && int(r.dist, 1, 9999) && (r.bpm === null || int(r.bpm, 30, 240)) && typeof r.whole === 'boolean';

export const inOrder = (runs: Run[]) => [...runs].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.id - b.id));
/** Adds a run, or replaces the one being edited. */
export const put = (runs: Run[], r: Run) => inOrder([...runs.filter((x) => x.id !== r.id), r]);
/** The longest run without walking, in hundredths of a mile. Runs with walk breaks don't count. */
export const longest = (runs: Run[]) => Math.max(0, ...runs.filter((r) => r.whole).map((r) => r.dist));
