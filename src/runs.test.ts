import { describe, expect, it } from 'vitest';
import { copyOf, mergeRuns, readFile, remind, runsNotCopied, toFile, WEEK } from './copies';
import { month } from './months';
import { blank, digits, isRun, paceOf, problem, put, showDist, showTime, toDraft, toRun, type Draft, type Run } from './runs';

const now = new Date(2027, 0, 29, 17), T = now.getTime();
const type = (keys: string, show: (d: string) => string, max: number) => [...keys].reduce((d, k) => digits(k === '<' ? show(d).slice(0, -1) : show(d) + k, d, max), '');
const draft = (p: Partial<Draft> = {}): Draft => ({ ...blank(now), time: '1024', dist: '80', bpm: '148', ...p }), run = (day: string, dist = 80, id = T): Run => ({ id, changed: id, day, secs: 624, dist, bpm: null });

describe('typing', () => {
  it('fills in the time from the right', () => expect(['1', '12', '123', '1234', '12345', '123456', '0', '1234<', '1<', '05'].map((k) => showTime(type(k, showTime, 5)))).toEqual(['0:01', '0:12', '1:23', '12:34', '123:45', '123:45', '', '1:23', '', '0:05']));
  it('fills in the distance from the right', () => expect(['1', '80', '123', '1230', '12305', '100', '1230<'].map((k) => showDist(type(k, showDist, 4)))).toEqual(['0.01', '0.80', '1.23', '12.30', '12.30', '1.00', '1.23']));
});
it('works out the pace', () => expect([paceOf(draft()), paceOf(draft({ time: '175' })), paceOf(draft({ dist: '' }))]).toEqual(['13:00', null, null]));
it('asks for a fix only when one is needed', () => {
  expect(problem(draft(), now)).toBeNull(); expect(problem(draft({ bpm: '' }), now)).toBeNull();
  for (const p of [{ day: '2027-01-30' }, { time: '' }, { time: '175' }, { dist: '' }, { bpm: '9' }]) expect(problem(draft(p), now)).not.toBeNull();
});
it('saves, edits and keeps runs in order', () => {
  const r = toRun(draft(), T); expect(isRun(r)).toBe(true); expect(r).toMatchObject({ secs: 624, dist: 80, bpm: 148, day: '2027-01-29' }); expect(toDraft(r)).toEqual(draft());
  expect(toDraft({ ...r, secs: 5 }).time).toBe('5'); expect(toDraft({ ...r, secs: 60 }).time).toBe('100');
  const all = put(put([], r), run('2027-01-05', 50, T + 1)); expect(all.map((x) => x.day)).toEqual(['2027-01-05', '2027-01-29']);
  const edited = put(all, toRun(draft({ dist: '90' }), T + 9, r)); expect([edited.length, edited[1].dist, edited[1].id]).toEqual([2, 90, T]);
});
it('keeps the walk breaks answer already saved with a run', () => { const old = { ...run('2027-01-01', 145), whole: false }; expect(isRun(old)).toBe(true); expect(toRun({ ...toDraft(old), dist: '150' }, T + 1, old)).toEqual({ ...old, changed: T + 1, dist: 150 }); expect(readFile(toFile([], [old], {}, T))).toMatchObject({ runs: [old] }); });
it('puts runs on their day in the calendar', () => { const m = month(2027, 0, [], now, [run('2027-01-05'), run('2027-01-05', 20, 5), run('2026-12-05')]); expect(m.cells.filter((c) => c.runs.length).map((c) => [c.date, c.runs.length])).toEqual([[5, 2]]); expect(m.planned).toBe(0); });
describe('backup', () => {
  const runs = [run('2027-01-05', 50, 5), run('2027-01-29')];
  it('holds runs, reads copies made before the run log, and leaves out damaged ones', () => {
    expect(readFile(toFile([], runs, {}, T))).toMatchObject({ runs, unreadable: 0 });
    const old = JSON.parse(toFile([], [], {}, T)); delete old.runs; expect(readFile(JSON.stringify(old))).toMatchObject({ runs: [], unreadable: 0 });
    const bad = [{ ...runs[0], day: '2027-02-31' }, { ...runs[0], secs: 0 }, { ...runs[0], dist: 1.5 }, null]; expect(readFile(toFile([], [...bad, runs[1]] as Run[], {}, T))).toMatchObject({ runs: [runs[1]], unreadable: 4 });
  });
  it('only adds missing runs, and notices edited ones', () => {
    expect(mergeRuns([{ ...runs[1], dist: 99 }], runs).map((r) => r.dist)).toEqual([50, 99]);
    const c = copyOf([], runs, T); expect([runsNotCopied(runs, c).length, runsNotCopied([runs[0], { ...runs[1], changed: T + 1 }], c).length, runsNotCopied(runs, { at: T, ids: [] }).length]).toEqual([0, 1, 2]);
    expect([remind([], runs, c, 0, T + WEEK), remind([], runs, null, 0, T)]).toEqual([false, true]);
  });
});
