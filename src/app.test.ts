import { describe, expect, it } from 'vitest';
import { motion, type LooseMove, type MoveName } from './motion';
import { DAYS, LIBRARY, TONES, type DayKey, type Muscle } from './library';
import { dose, lastSets, movesFor, musclesOf, target, trainedYesterday, upcoming, week, type Feel, type WorkoutLog } from './plan';
import { begin, position, reduce, remaining, reopen, toLog, type Action, type Session } from './session';
import { LOOSE } from './warmup';
import { describe as say, describeLog, lastLike, suggest, type Minutes } from './amrap';
import { recovery, when, type Sore } from './recovery';
import { shade } from './body';
import type { Run } from './runs';

const at = (d: number, h = 9) => new Date(2026, 11, d, h);
const log = (d: Date, key: DayKey = 'mon', feel: Feel | null = null, reps = [10, 10]): WorkoutLog => ({ startedAt: d.getTime(), finishedAt: d.getTime(), key, mode: 'full', feel, muscles: ['Legs', 'Core'], sets: [{ move: 'squat', reps, target: 10 }] });
const of = (logs: WorkoutLog[], now: Date, m: string) => recovery(logs, [], {}, now.getTime()).find((r) => r.muscle === m)!;
const plan = (now: Date, logs: WorkoutLog[]) => week(now, logs).filter((d) => d.key).map((d) => `${d.long.slice(0, 3)} ${d.key}${d.log ? '*' : ''}${d.movedFrom ? ' from ' + d.movedFrom : ''}${d.skipped ? ' skipped' : ''}`);

describe('week', () => {
  it('runs Sunday to Saturday across the new year', () => {
    expect(week(at(29), []).map((d) => d.date)).toEqual([27, 28, 29, 30, 31, 1, 2]);
    expect(week(new Date(2027, 0, 3), []).map((d) => d.date)).toEqual([3, 4, 5, 6, 7, 8, 9]);
  });
  it('plans Monday, Wednesday and Friday', () => {
    expect(plan(at(27), [])).toEqual(['Mon mon', 'Wed wed', 'Fri fri']);
    expect(plan(at(28, 20), [log(at(28))])).toEqual(['Mon mon*', 'Wed wed', 'Fri fri']);
  });
  const old = [log(at(21), 'mon'), log(at(23), 'wed'), log(at(25), 'fri')];
  it('gives a missed workout one more day, then skips it and moves nothing else', () => {
    expect(plan(at(29), old)).toEqual(['Tue mon from Monday', 'Wed wed', 'Fri fri']);
    expect(plan(at(30), old)).toEqual(['Mon mon skipped', 'Wed wed', 'Fri fri']);
    expect(plan(at(31), [...old, log(at(28))])).toEqual(['Mon mon*', 'Thu wed from Wednesday', 'Fri fri']);
  });
  it('keeps the week in place after a late workout', () => {
    const late = [...old, log(at(29))];
    expect(plan(at(29, 20), late)).toEqual(['Tue mon*', 'Wed wed', 'Fri fri']);
    expect([trainedYesterday(at(30), late), trainedYesterday(at(31), late)]).toEqual([true, false]);
  });
  it('uses Saturday only for a missed Friday and starts every week on Monday', () => {
    const missedFri = [log(at(28)), log(at(30), 'wed')];
    expect(plan(new Date(2027, 0, 2), missedFri)).toEqual(['Mon mon*', 'Wed wed*', 'Sat fri from Friday']);
    expect(plan(new Date(2027, 0, 2), [...missedFri, log(at(32), 'fri')])).toEqual(['Mon mon*', 'Wed wed*', 'Fri fri*']);
    expect(plan(new Date(2027, 0, 2, 20), [...missedFri, log(at(33), 'fri')])).toEqual(['Mon mon*', 'Wed wed*', 'Sat fri*']);
    expect(plan(new Date(2027, 0, 3), missedFri)).toEqual(['Mon mon', 'Wed wed', 'Fri fri']);
  });
  it('does not call days before the first workout skipped', () => {
    expect(plan(at(31), [])).toEqual(['Thu wed', 'Fri fri']);
    expect(plan(new Date(2027, 0, 1), [log(at(31), 'wed')])).toEqual(['Thu wed*', 'Fri fri']);
  });
  it('does not repeat a workout done early', () => expect(plan(at(28, 20), [...old, log(at(28), 'wed')])).toEqual(['Mon wed*', 'Fri fri']));
});
describe('plan', () => {
  it('trains every muscle group at least twice a week', () => {
    for (const m of (Object.keys(TONES) as Muscle[]).filter((x) => x !== 'Arms')) expect((['mon', 'wed', 'fri'] as const).filter((k) => musclesOf(movesFor(k, 'full')).includes(m)).length, m).toBeGreaterThanOrEqual(2);
  });
  it('has three exercises in the short version and six in the full one', () => { for (const k of ['mon', 'wed', 'fri'] as const) { expect(movesFor(k, 'short')).toHaveLength(3); expect(new Set(movesFor(k, 'full')).size).toBe(6); expect(DAYS[k].focus.every((m) => musclesOf(movesFor(k, 'full')).includes(m))).toBe(true); } });
  it('describes sets', () => { expect(dose(LIBRARY.plank, 'full')).toBe('2 sets of 20 sec'); expect(dose(LIBRARY.row, 'short')).toBe('2 circuits of 10 each side'); });
  it('sets the next target from how it felt, within limits', () => {
    const next = (f: Feel | null, reps?: number[]) => target([log(at(28), 'mon', f, reps)], 'squat');
    expect([target([], 'squat'), next('easy'), next('right'), next(null), next('hard')]).toEqual([10, 11, 10, 10, 8]);
    expect(next('easy', [40, 40])).toBe(15);
  });
});
describe('circuit', () => {
  const T = 1e12, old = [log(at(21), 'mon'), log(at(23), 'wed'), log(at(25), 'fri')], c = (d: Date) => log(d, 'circuit');
  const did = (feel: Feel | null, n = 2): WorkoutLog => ({ ...c(at(28)), feel, sets: DAYS.circuit.moves.map((move) => ({ move, reps: Array(n).fill(5), target: 5 })) });
  it('counts as the day it is done on, or the day before if that was missed', () => {
    expect(plan(at(29), [...old, c(at(28))])).toEqual(['Mon circuit*', 'Wed wed', 'Fri fri']);
    expect(plan(at(30), [...old, c(at(29))])).toEqual(['Tue circuit*', 'Wed wed', 'Fri fri']);
  });
  it('is a bonus on a rest day and never replaces a finished workout', () => {
    const w = week(at(29, 20), [...old, log(at(28)), c(at(28, 20)), c(at(29))]);
    expect(w.filter((d) => d.log && !d.extra).map((d) => d.long)).toEqual(['Monday']);
    expect([w[1].key, w[1].also, w[2].key, w[3].key]).toEqual(['mon', DAYS.circuit.title, 'circuit', 'wed']);
  });
  it('keeps its numbers apart from the main plan', () => {
    expect(target([did('easy')], 'squat')).toBe(10);
    expect(lastSets([did('easy')], 'squat')).toBeUndefined();
  });
  const go = (minutes: Minutes = 10) => reduce(reduce(begin('circuit', 'short', [], T, minutes), { type: 'skipAll' }, T), { type: 'pause' }, T);
  it('waits for a tap, then counts rounds with a break while the clock runs', () => {
    const ready = reduce(begin('circuit', 'short', [], T), { type: 'skipAll' }, T);
    expect([ready.phase, remaining(ready, T + 99_000)]).toEqual(['amrap', 600_000]);
    expect(reduce(ready, { type: 'round' }, T).amrap!.rounds).toBe(0);
    let s = reduce(go(), { type: 'round' }, T + 120_000);
    expect([s.amrap!.rounds, s.amrap!.breakEnd, remaining(s, T + 135_000)]).toEqual([1, T + 135_000, 465_000]);
    s = reduce(s, { type: 'skipBreak' }, T + 125_000); expect(s.amrap!.breakEnd).toBeNull();
    s = reduce(reduce(s, { type: 'round' }, T + 200_000), { type: 'undoRound' }, T + 201_000); expect(s.amrap!.rounds).toBe(1);
    s = reduce(s, { type: 'pause' }, T + 300_000); expect(remaining(s, T + 999_000)).toBe(300_000);
  });
  it('stays open when time is up, so the circuit under way can be finished or left', () => {
    let s = reduce(go(), { type: 'round' }, T + 200_000); s = reduce(s, { type: 'round' }, T + 595_000); expect(s.amrap!.breakEnd).toBeNull();
    s = reduce(s, { type: 'tick' }, T + 900_000); expect([s.phase, s.amrap!.seconds, s.left, s.activeAt]).toEqual(['amrap', 600, 0, T + 600_000]);
    expect(reduce(s, { type: 'tick' }, T + 950_000)).toBe(s);
    const stop = reduce(s, { type: 'next' }, T + 610_000), finish = reduce(s, { type: 'round' }, T + 660_000);
    expect([stop.phase, stop.amrap!.rounds, finish.phase, finish.amrap!.rounds]).toEqual(['stretch', 2, 'stretch', 3]);
    const l = toLog(reduce(finish, { type: 'skipAll' }, T + 670_000));
    expect(l.amrap).toEqual({ minutes: 10, level: 0, seconds: 600, rounds: 3 }); expect(say(l.amrap!)).toBe('3 circuits');
    expect(l.sets.map((x) => x.reps.reduce((a, b) => a + b, 0))).toEqual([15, 15, 15, 15, 15, 30, 15, 15]);
  });
  it('can stop early and keep going', () => {
    let s = reduce(reduce(go(), { type: 'round' }, T + 60_000), { type: 'end' }, T + 100_000); expect([s.phase, s.amrap!.seconds]).toEqual(['summary', 100]);
    s = reduce(s, { type: 'resume' }, T + 200_000); expect([s.phase, s.endAt, remaining(s, T + 999_000)]).toEqual(['amrap', null, 500_000]);
  });
  it('keeps a forgotten circuit with the time it really ended', () => {
    const r = reopen(reduce(go(), { type: 'round' }, T + 60_000), T + 5 * 3_600_000)!;
    expect([r.phase, toLog(r).amrap!.rounds, toLog(r).finishedAt]).toEqual(['summary', 1, T + 60_000]); expect(reopen(go(), T + 5 * 3_600_000)).toBeNull();
  });
  const l = (d: number, rounds: number, feel: Feel | null = null, level = 0, minutes: Minutes = 10, seconds = minutes * 60): WorkoutLog => ({ ...did(feel), finishedAt: d, amrap: { minutes, seconds, rounds, level } });
  it('compares only circuits with the same clock and reps, and reads older ones', () => {
    const logs = [l(1, 3), l(2, 5, null, 1), l(3, 6, null, 0, 15), l(4, 1, null, 0, 10, 200), did('easy')];
    expect([lastLike(logs, 10, 0)!.rounds, lastLike(logs, 10, 1)!.rounds, lastLike(logs, 15, 1)]).toEqual([3, 5, undefined]);
    expect(describeLog(did('easy'))).toBe('2 circuits'); expect(say({ minutes: 10, seconds: 600, rounds: 1, extra: 12 })).toBe('1 circuit');
  });
  it('suggests more reps after two good circuits in a row, and asks again only after two more', () => {
    const at0 = { level: 0, since: 0 };
    expect([[l(1, 4)], [l(1, 4), l(2, 4)], [l(1, 4), l(2, 3)], [l(1, 4, 'hard'), l(2, 4)], [l(1, 4), l(2, 5, 'easy', 0, 15)]].map((x) => suggest(x, at0))).toEqual([null, 1, null, null, 1]);
    expect(suggest([l(1, 4), l(2, 4)], { level: 0, since: 3 })).toBeNull(); expect(suggest([l(1, 4), l(2, 4), l(4, 4), l(5, 4)], { level: 0, since: 3 })).toBe(1);
    expect([suggest([l(4, 4, null, 1), l(5, 4, null, 1)], { level: 1, since: 3 }), suggest([l(4, 4, null, 2), l(5, 4, null, 2)], { level: 2, since: 3 })]).toEqual([2, null]);
    expect([suggest([l(4, 2, 'hard', 1)], { level: 1, since: 3 }), suggest([l(4, 2, 'hard')], at0)]).toEqual([0, null]);
  });
});
describe('session', () => {
  const T = 1e12, run = (s: Session, ...a: Action['type'][]) => a.reduce((x, type) => reduce(x, { type } as Action, T), s);
  it('warm-up and stretch last as long as Home says', () => {
    const min = (p: 'warm' | 'stretch', m: 'full' | 'short') => LOOSE[p][m].seconds * LOOSE[p][m].moves.length / 60;
    expect([min('warm', 'full'), min('stretch', 'full'), min('warm', 'short'), min('stretch', 'short')]).toEqual([5, 3, 2, 2]);
  });
  it('walks through a whole full workout', () => {
    let s = run(begin('wed', 'full', [], T), 'skipAll'), n = 0;
    while (position(s)) { s = run(s, LIBRARY[movesFor('wed', 'full')[position(s)!.i]].seconds ? 'hold' : 'log'); if (s.phase === 'hold') s = reduce(s, { type: 'tick' }, T + 20_000); if (s.phase === 'rest') s = run(s, 'next'); n++; }
    expect(n).toBe(12); expect(s.phase).toBe('stretch');
    s = run(s, 'next', 'next', 'next', 'next'); expect(s.phase).toBe('summary');
    const l = toLog(s); expect(l.sets.map((x) => x.reps.length)).toEqual([2, 2, 2, 2, 2, 2]); expect(l.sets[5].reps).toEqual([20, 20]);
  });
  it('goes through a quick workout in two rounds, and undoes in the same order', () => {
    let s = run(begin('fri', 'short', [], T), 'skipAll'); const order: string[] = [];
    while (position(s)) { const p = position(s)!; order.push(`${p.set}${p.i}`); const u = run(s, 'log', 'undo'); expect(position(u)).toEqual(p); s = run(s, 'log'); if (s.phase === 'rest') s = run(s, 'next'); }
    expect(order).toEqual(['00', '01', '02', '10', '11', '12']); expect(s.phase).toBe('stretch');
    expect(toLog(s).sets.map((x) => x.reps)).toEqual([[8, 8], [8, 8], [10, 10]]);
  });
  it('rest follows the clock, pauses, extends and ends by itself', () => {
    let s = run(begin('mon', 'short', [], T), 'skipAll', 'log'); expect(remaining(s, T + 30_000)).toBe(15_000);
    s = reduce(s, { type: 'addRest' }, T); expect(remaining(s, T + 30_000)).toBe(30_000);
    const p = reduce(s, { type: 'pause' }, T + 30_000); expect(remaining(p, T + 999_000)).toBe(30_000);
    expect(reduce(s, { type: 'tick' }, T + 59_000)).toBe(s); expect(reduce(s, { type: 'tick' }, T + 60_000).phase).toBe('work');
  });
  it('undoes the last set and keeps its number', () => {
    const s = reduce(run(begin('mon', 'full', [], T), 'skipAll'), { type: 'reps', by: -3 }, T), u = run(s, 'log', 'undo');
    expect([u.phase, u.reps, position(u)]).toEqual(['work', 7, { i: 0, set: 0 }]);
  });
  it('logs only what was done when ended early', () => {
    const l = toLog(run(begin('mon', 'full', [], T), 'skipAll', 'log', 'end')); expect(l.sets).toHaveLength(1); expect(l.muscles).toEqual(['Legs']);
  });
  it('resumes soon after, and closes a forgotten workout', () => {
    const s = run(begin('mon', 'full', [], T), 'skipAll'), later = T + 4 * 3_600_000;
    expect(reopen(s, T + 60_000)).toBe(s); expect(reopen(s, later)).toBeNull();
    const r = reopen(run(s, 'log'), later)!; expect(r.phase).toBe('summary'); expect(toLog(r).finishedAt).toBe(T);
  });
});
describe('recovery', () => {
  const done = (key: DayKey, n: number, feel: Feel | null = null, d = at(29)): WorkoutLog => ({ ...log(d, key, feel), mode: 'short', sets: movesFor(key, 'short').map((move) => ({ move, reps: Array<number>(n).fill(8), target: 8 })) });
  const run = (min: number, d = at(29)): Run => ({ id: d.getTime(), changed: d.getTime(), day: '2026-12-29', secs: min * 60, dist: 100, bpm: null });
  const legs = (runs: Run[], now: Date, sore: Sore = {}, logs: WorkoutLog[] = []) => recovery(logs, runs, sore, now.getTime()).find((r) => r.muscle === 'Legs')!;
  it('is ready with nothing logged', () => expect(recovery([], [], {}, Date.now()).every((r) => !r.heat && !r.hoursLeft && !r.sore)).toBe(true));
  it('is strongest right after a workout, then fades to nothing', () => {
    const logs = [done('fri', 2)], [now, later, end] = [at(29), at(30), at(31, 23)].map((t) => of(logs, t, 'Shoulders'));
    expect(now.heat).toBe(1);
    expect(later.heat).toBeGreaterThan(0); expect(later.heat).toBeLessThan(0.5);
    expect(end).toMatchObject({ heat: 0, hoursLeft: 0 });
    expect(of(logs, at(29), 'Back').heat).toBe(0);
  });
  it('lasts longer after more sets or a hard workout, and shorter after an easy one', () => {
    const left = (n: number, feel: Feel | null) => of([done('fri', n, feel)], at(29), 'Legs').hoursLeft;
    expect(left(4, null)).toBeGreaterThan(left(2, null));
    expect(left(2, 'hard')).toBeGreaterThan(left(2, 'right')); expect(left(2, 'easy')).toBeLessThan(left(2, 'right'));
    expect(left(2, null)).toBe(left(2, 'right'));
  });
  it('counts helping muscles half and ignores sets with no reps', () => {
    const press = { ...done('fri', 2), sets: [{ move: 'press' as const, reps: [8, 0], target: 8 }] };
    expect(of([press], at(29), 'Shoulders').heat).toBe(0.5); expect(of([press], at(29), 'Arms').heat).toBe(0.25);
  });
  it('colors legs by how long a run was', () => {
    const [short, mid, long] = [5, 25, 60].map((m) => legs([run(m)], at(29)));
    expect(mid.hoursLeft).toBe(24.5); expect(mid.heat).toBe(0.75);
    expect(short.heat).toBeLessThan(mid.heat); expect(long).toMatchObject({ heat: 1, hoursLeft: 42 });
    expect(recovery([], [run(25)], {}, at(29).getTime()).filter((r) => r.heat).map((r) => r.muscle)).toEqual(['Legs']);
  });
  it('counts a run typed in on a later day from noon of its own day', () => expect(legs([{ ...run(25), id: at(30, 9).getTime() }], at(30)).hoursLeft).toBe(3.5));
  it('keeps the longer of a run and a workout', () => {
    const logs = [done('fri', 2)], alone = of(logs, at(29), 'Legs');
    expect(legs([run(5)], at(29), {}, logs)).toMatchObject({ hoursLeft: alone.hoursLeft, heat: 1 });
  });
  it('keeps a sore muscle colored for a day', () => {
    const sore = { Legs: at(29).getTime() };
    expect(legs([], at(30, 8), sore)).toMatchObject({ sore: true, hoursLeft: 1, heat: 0.6 });
    expect(legs([], at(30, 9), sore)).toMatchObject({ sore: false, hoursLeft: 0, heat: 0 });
  });
  it('says when in plain words', () => {
    const say = (h: number, from: Date) => when(h, from.getTime());
    expect([say(2, at(29, 20)), say(6, at(29, 20)), say(3, at(29, 9)), say(24, at(29, 18)), say(38, at(29, 18))]).toEqual(['tonight', 'tonight', 'this afternoon', 'tomorrow evening', 'Thursday morning']);
  });
  it('shows white only when a muscle is ready', () => {
    const white = shade('Legs', 0).map((c) => Math.round(c * 255));
    expect(white).toEqual([230, 220, 203]);
    expect(shade('Legs', 0.01).map((c) => Math.round(c * 255))).not.toEqual(white);
  });
});
it('loops every move without a jump or a broken number', () => {
  const loose = [LOOSE.warm, LOOSE.stretch].flatMap((x) => [...x.full.moves, ...x.short.moves]).map((x) => x.move);
  for (const m of [...Object.keys(LIBRARY), ...loose] as (MoveName | LooseMove)[]) {
    const { at } = motion(m), steps = Array.from({ length: 81 }, (_, i) => at(i / 80));
    expect(steps[80]).toEqual(steps[0]);
    expect(JSON.stringify(steps)).not.toMatch(/NaN|null/);
    expect(new Set(steps.map((x) => JSON.stringify(x))).size).toBeGreaterThan(5); // it really moves
  }
});

describe('what comes next', () => {
  // Dec 28 2026 is a Monday.
  const next = (now: Date, logs: WorkoutLog[]) => { const n = upcoming(now, logs); return `${n.day} ${n.key}`; };
  const circuit = (d: Date) => log(d, 'circuit');
  it('names the next planned workout', () => {
    expect(next(at(28), [])).toBe('Today mon');
    expect(next(at(28, 20), [log(at(28))])).toBe('Wednesday wed');
    expect(next(at(29, 20), [log(at(28)), circuit(at(29))])).toBe('Wednesday wed');
    expect(next(at(30, 20), [log(at(28)), log(at(30), 'wed')])).toBe('Friday fri');
  });
  it('goes on to next week after the last one', () => {
    expect(next(at(32, 20), [log(at(28)), log(at(30), 'wed'), log(at(32), 'fri')])).toBe('Monday mon');
    expect(next(at(33, 20), [log(at(30), 'wed'), log(at(33), 'fri')])).toBe('Monday mon');
  });
  it('leaves out one done early, and counts a missed one as today', () => {
    expect(next(at(29, 20), [log(at(28)), log(at(29), 'wed')])).toBe('Friday fri');
    expect(next(at(29), [log(at(25), 'fri')])).toBe('Today mon');
  });
  it('a circuit in place of the day\'s workout moves on too', () => expect(next(at(28, 20), [circuit(at(28))])).toBe('Wednesday wed'));
});
