import { describe, expect, it } from 'vitest';
import { month, progress } from './months';
import { copyOf, merge, notCopied, readFile, remind, toFile, WEEK } from './copies';
import type { DayKey } from './library';
import { circuitsDone, combine, fewestCircuits, setCircuits, type WorkoutLog } from './plan';

const at = (d: number, h = 18, m = 0) => new Date(2027, m, d, h);
const log = (d: Date, key: DayKey, reps: number[] = [10, 10], mode: 'full' | 'short' = 'full'): WorkoutLog => ({ startedAt: d.getTime() - 6e5, finishedAt: d.getTime(), key, mode, feel: 'right', muscles: ['Legs'],
  sets: [{ move: key === 'wed' ? 'plank' : 'squat', reps, target: 10 }], ...(key === 'circuit' && { amrap: { minutes: 10 as const, seconds: 600, rounds: 3, level: 0 } }) });
const jan = (logs: WorkoutLog[], now: Date) => month(2027, 0, logs, now), missed = (m: ReturnType<typeof jan>) => m.cells.filter((c) => c.missed).map((c) => c.date);

describe('calendar', () => {
  const start = [log(at(1), 'fri')];
  it('lays out the month', () => { const m = jan([], at(1)); expect([m.blanks, m.cells.length, m.cells[0].today, m.cells[0].later, m.cells[1].later, m.planned]).toEqual([5, 31, true, false, true, 0]); });
  it('counts only days that are settled, and none before the first workout', () => {
    const m = jan(start, at(4)); expect([m.done, m.planned, missed(m)]).toEqual([1, 1, []]);
    expect(missed(jan(start, at(5)))).toEqual([]); // Monday can still be done on Tuesday
    expect(missed(jan(start, at(6)))).toEqual([4]);
    expect(month(2026, 11, start, at(6)).planned).toBe(0);
  });
  it('misses a Friday only after Saturday', () => { const l = [...start, log(at(4), 'mon'), log(at(6), 'wed')]; expect(missed(jan(l, at(9)))).toEqual([]); expect(missed(jan(l, at(10)))).toEqual([8]); });
  it('counts a late workout once, and keeps circuits and repeats as extras', () => {
    const l = [...start, log(at(5), 'mon'), log(at(6), 'wed'), log(at(7), 'circuit'), log(at(8), 'fri'), log(at(9), 'fri')], m = jan(l, at(11));
    expect([m.done, m.planned, m.extra, m.circuits, missed(m)]).toEqual([4, 4, 2, 1, []]);
  });
  it('lets a circuit stand in for a missed workout', () => { const m = jan([...start, log(at(4), 'circuit')], at(6)); expect([m.done, m.planned, m.extra]).toEqual([2, 2, 0]); });
  it('handles a week split between two months', () => {
    const l = [log(at(25), 'mon'), log(at(27), 'wed'), log(at(29), 'fri'), log(at(1, 18, 1), 'mon'), log(at(3, 18, 1), 'wed')], now = at(28, 9, 2);
    expect(missed(month(2027, 1, l, now))).toEqual([5, 8, 10, 12, 15, 17, 19, 22, 24, 26]); expect(month(2027, 1, l, now).done).toBe(2); expect(jan(l, now).done).toBe(3);
  });
});
it('compares best sets whatever the number of sets, without circuits', () => {
  const p = progress([log(at(1), 'fri', [8], 'short'), log(at(4), 'mon', [9, 10]), log(at(5), 'circuit', [30]), log(at(6), 'wed', [20]), log(at(8), 'fri', [11, 9, 9])]);
  expect(p.map((x) => [x.move, x.points.map((y) => y.best)])).toEqual([['squat', [8, 10, 11]]]);
});
describe('backup', () => {
  const T = at(10).getTime(), logs = [log(at(1), 'fri', [8], 'short'), log(at(4), 'mon'), log(at(5), 'circuit')], settings = { mode: 'short' as const, minutes: 15 as const, circuit: { level: 1, since: 5 } };
  it('still reads backups made when the app was called Fitness coach', () => expect(readFile(JSON.stringify({ app: 'fitness-coach', version: 1, savedAt: T, settings, logs, runs: [] }))).toMatchObject({ logs, unreadable: 0 }));
  it('carries the name, and older backups without one still work', () => {
    const name = (s: object) => { const r = readFile(toFile(logs, [], s, T)); return typeof r === 'string' ? r : r.settings.name; };
    expect(name({ name: '  Sam ' })).toBe('Sam'); expect(name({})).toBeUndefined(); expect(name({ name: 7 })).toBeUndefined(); expect(name({ name: '   ' })).toBeUndefined();
  });
  it('comes back exactly as it was saved', () => expect(readFile(toFile(logs, [], settings, T))).toEqual({ savedAt: T, logs, runs: [], settings, unreadable: 0 }));
  it('turns down other files', () => {
    for (const t of ['', 'hello', '[]', 'null', '{"logs":[]}', toFile(logs, [], {}, T).replace('"version": 1', '"version": 2')]) expect(typeof readFile(t), t).toBe('string');
  });
  it('leaves out damaged workouts and keeps the rest', () => {
    const bad = [{ ...logs[0], key: 'xx' }, { ...logs[0], key: 'toString' }, { ...logs[0], sets: [{ move: 'nope', reps: [1], target: 1 }] }, { ...logs[0], finishedAt: 'x' }, null, { ...logs[2], amrap: { minutes: 3 } }];
    const r = readFile(toFile([...bad, logs[1]] as WorkoutLog[], [], { mode: 'odd' } as never, T)); expect(r).toMatchObject({ logs: [logs[1]], unreadable: 6, settings: {} });
  });
  it('only adds what is missing, in order', () => {
    const mine = [{ ...logs[1], feel: 'hard' as const }];
    expect(merge(mine, logs)).toEqual([logs[0], mine[0], logs[2]]); expect(merge(logs, logs)).toEqual(logs); expect(merge([], logs)).toEqual(logs);
  });
  it('reminds at most weekly, and only about workouts in no copy', () => {
    expect([remind([], [], null, 0, T), remind(logs, [], null, 0, T), remind(logs, [], null, T, T + WEEK - 1), remind(logs, [], null, T, T + WEEK)]).toEqual([false, true, false, true]);
    const c = copyOf(logs, [], T); expect(remind(logs, [], c, 0, T + 2 * WEEK)).toBe(false);
    const more = [...logs, log(at(11), 'mon')]; expect([notCopied(more, c).length, remind(more, [], c, 0, T + WEEK - 1), remind(more, [], c, 0, T + WEEK)]).toEqual([1, false, true]);
    expect(notCopied(more, copyOf([more[3]], [], T - 1, c))).toEqual([]);
  });
});
describe('a Quick Workout done twice in a day', () => {
  const q = (d: Date, n = 1, moves = ['press', 'curl', 'squat'] as const): WorkoutLog => ({ startedAt: d.getTime() - 6e5, finishedAt: d.getTime(), key: 'fri', mode: 'short', feel: null, muscles: ['Arms'], sets: moves.map((move) => ({ move, target: 8, reps: Array(n).fill(8) })) });
  it('shows as one workout with two circuits, and leaves the saved ones alone', () => {
    const logs = [q(at(1, 15)), q(at(1, 16))], was = JSON.stringify(logs), [one, ...rest] = combine(logs);
    expect([rest.length, circuitsDone(one), one.sets.map((s) => s.reps), one.finishedAt - one.startedAt]).toEqual([0, '2 circuits', [[8, 8], [8, 8], [8, 8]], 12e5]);
    expect(JSON.stringify(logs)).toBe(was); expect(jan(combine(logs), at(1))).toMatchObject({ done: 1, planned: 1, extra: 0 });
  });
  it('keeps other days and other workouts apart', () => expect(combine([q(at(1)), q(at(8)), { ...q(at(8, 20)), mode: 'full' }, log(at(8, 21), 'circuit'), log(at(8, 22), 'circuit')])).toHaveLength(5));
  it('counts only whole circuits', () => { expect(circuitsDone(q(at(1), 2))).toBe('2 circuits'); expect(circuitsDone(combine([q(at(1)), { ...q(at(1, 20)), sets: [q(at(1)).sets[0]] }])[0])).toBe('1 circuit'); expect(circuitsDone({ ...q(at(1)), sets: [q(at(1)).sets[0]] })).toBe('Part of a circuit'); expect(circuitsDone(log(at(1), 'fri'))).toBeUndefined(); });
  it('can be corrected, changing only the latest save', () => {
    const other = log(at(4), 'mon'), solo = [q(at(1)), other], two = setCircuits(solo, combine(solo)[0], 2, 77);
    expect([two[0].sets.map((s) => s.reps), circuitsDone(two[0]), two[0].changed, two[1] === other, two[0].finishedAt]).toEqual([[[8, 8], [8, 8], [8, 8]], '2 circuits', 77, true, solo[0].finishedAt]);
    expect(circuitsDone(setCircuits(two, two[0], 1, 78)[0])).toBe('1 circuit'); expect(setCircuits(solo, solo[0], 0, 1)).toBe(solo);
    const pair = [q(at(1, 15)), q(at(1, 16))], shown = combine(pair)[0], three = setCircuits(pair, shown, 3, 9);
    expect([fewestCircuits(pair, shown), three[0] === pair[0], circuitsDone(combine(three)[0]), setCircuits(pair, shown, 1, 9)]).toEqual([2, true, '3 circuits', pair]);
  });
  it('counts as not backed up after a correction, and survives a backup', () => {
    const solo = [q(at(1))], c = copyOf(solo, [], 5), fixed = setCircuits(solo, solo[0], 2, at(2).getTime());
    expect([notCopied(solo, c).length, notCopied(fixed, c).length, notCopied(fixed, copyOf(fixed, [], 6, c)).length]).toEqual([0, 1, 0]);
    expect(readFile(toFile(fixed, [], {}, 9))).toMatchObject({ logs: fixed, unreadable: 0 }); expect(merge(fixed, solo)).toEqual(fixed);
  });
});
