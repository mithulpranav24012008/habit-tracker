import { describe, expect, test } from 'vitest';
import { type Day, addDays, dayOf, isDay, startOfWeek, weekday } from './days';
import { type Habit, type Schedule, type Status, changeSchedule, isWanted, stats, weekProgress } from './habits';

const habit = (schedule: Schedule, createdOn: Day, more: Partial<Habit> = {}): Habit => ({
  id: 'h', name: 'Read', createdOn, order: 0, archived: false, remindAt: null, schedules: [{ from: createdOn, schedule }], ...more,
});
const marks = (done: Day[], skip: Day[] = []) => new Map<Day, Status>([...done.map((d) => [d, 'done'] as const), ...skip.map((d) => [d, 'skip'] as const)]);
const range = (from: Day, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));
const daily: Schedule = { type: 'daily' };
const MON = 1;
// 2026-03-02 is a Monday.

describe('days', () => {
  test('arithmetic crosses months, leap days and clock changes', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(range('2026-03-07', 3)).toEqual(['2026-03-07', '2026-03-08', '2026-03-09']); // US spring forward
    expect(range('2026-10-31', 3)).toEqual(['2026-10-31', '2026-11-01', '2026-11-02']); // US fall back
  });
  test('weekdays and week starts', () => {
    expect(weekday('2026-03-02')).toBe(1);
    expect(weekday('1969-12-31')).toBe(3);
    expect(startOfWeek('2026-03-08', 1)).toBe('2026-03-02');
    expect(startOfWeek('2026-03-08', 0)).toBe('2026-03-08');
  });
  test('late nights belong to the day before', () => {
    expect(dayOf(new Date(2026, 2, 5, 2, 59), 3)).toBe('2026-03-04');
    expect(dayOf(new Date(2026, 2, 5, 3, 0), 3)).toBe('2026-03-05');
    expect(dayOf(new Date(2026, 2, 5, 0, 0), 0)).toBe('2026-03-05');
    expect(dayOf(new Date(2026, 0, 1, 1, 0), 3)).toBe('2025-12-31');
  });
  test('the night the clocks change still moves forward one day', () => {
    // One minute apart around 3 am, whatever the zone does that night.
    const three = new Date(2026, 2, 8, 3, 0);
    expect(dayOf(three, 3)).toBe('2026-03-08');
    expect(dayOf(new Date(2026, 2, 8, 0, 30), 3)).toBe('2026-03-07');
  });
  test('rejects dates that do not exist', () => {
    expect(isDay('2026-02-28')).toBe(true);
    for (const bad of ['2026-02-30', '2026-13-01', '2026-2-3', '', null, 20260202]) expect(isDay(bad)).toBe(false);
  });
});

describe('daily streaks', () => {
  test('today still open does not break the streak', () => {
    expect(stats(habit(daily, '2026-03-02'), marks(range('2026-03-02', 5)), '2026-03-07', MON)).toMatchObject({ unit: 'day', current: 5, best: 5, total: 5 });
  });
  test('today counts once done', () => {
    expect(stats(habit(daily, '2026-03-02'), marks(range('2026-03-02', 6)), '2026-03-07', MON).current).toBe(6);
  });
  test('a missed day ends it and the best is kept', () => {
    const s = stats(habit(daily, '2026-03-02'), marks([...range('2026-03-02', 4), '2026-03-07']), '2026-03-07', MON);
    expect(s).toMatchObject({ current: 1, best: 4, recent: { kept: 4, of: 5 } });
  });
  test('a skipped day neither adds nor breaks', () => {
    expect(stats(habit(daily, '2026-03-02'), marks(['2026-03-02', '2026-03-03', '2026-03-05'], ['2026-03-04']), '2026-03-05', MON)).toMatchObject({ current: 3, best: 3, recent: { kept: 2, of: 2 } });
  });
  test('marking days before the habit was added extends it', () => {
    expect(stats(habit(daily, '2026-03-05'), marks(range('2026-03-02', 4)), '2026-03-05', MON).current).toBe(4);
  });
  test('survives both clock changes', () => {
    expect(stats(habit(daily, '2026-03-01'), marks(range('2026-03-01', 260)), addDays('2026-03-01', 259), MON).current).toBe(260);
  });
  test('ignores marks in the future', () => {
    expect(stats(habit(daily, '2026-03-02'), marks(['2026-03-02', '2026-03-09']), '2026-03-02', MON)).toMatchObject({ current: 1, total: 1 });
  });
  test('a new habit has nothing to judge', () => {
    expect(stats(habit(daily, '2026-03-02'), marks([]), '2026-03-02', MON)).toEqual({ unit: 'day', current: 0, best: 0, total: 0, recent: null });
  });
});

describe('chosen days', () => {
  const mwf = habit({ type: 'days', days: [1, 3, 5] }, '2026-03-02');
  test('days off do not break the streak', () => {
    expect(stats(mwf, marks(['2026-03-02', '2026-03-04', '2026-03-06', '2026-03-09']), '2026-03-10', MON)).toMatchObject({ unit: 'time', current: 4, best: 4 });
  });
  test('extra days are totalled but do not extend it', () => {
    expect(stats(mwf, marks(['2026-03-02', '2026-03-03']), '2026-03-03', MON)).toMatchObject({ current: 1, total: 2 });
  });
  test('missing an expected day breaks it', () => {
    expect(stats(mwf, marks(['2026-03-02', '2026-03-06']), '2026-03-07', MON)).toMatchObject({ current: 1, best: 1 });
  });
});

describe('times a week', () => {
  const three = habit({ type: 'weekly', times: 3 }, '2026-03-02');
  const week = (monday: Day, n: number) => range(monday, n);
  test('counts weeks that met the goal, on any days', () => {
    expect(stats(three, marks([...week('2026-03-02', 3), ...week('2026-03-11', 4)]), '2026-03-16', MON)).toMatchObject({ unit: 'week', current: 2, best: 2 });
  });
  test('this week can extend but not break', () => {
    expect(stats(three, marks([...week('2026-03-02', 3), '2026-03-09']), '2026-03-15', MON).current).toBe(1);
    expect(stats(three, marks([...week('2026-03-02', 3), ...week('2026-03-09', 3)]), '2026-03-11', MON).current).toBe(2);
  });
  test('a short week breaks it once it has ended', () => {
    expect(stats(three, marks([...week('2026-03-02', 3), ...week('2026-03-09', 2)]), '2026-03-16', MON)).toMatchObject({ current: 0, best: 1 });
  });
  test('skips lower that week\'s goal', () => {
    const m = marks(week('2026-03-09', 2), ['2026-03-12']);
    expect(weekProgress(three, m, '2026-03-12', MON)).toEqual({ done: 2, target: 2 });
    expect(stats(three, m, '2026-03-16', MON).current).toBe(1);
  });
  test('a week skipped entirely is neutral', () => {
    expect(stats(three, marks([...week('2026-03-02', 3), ...week('2026-03-16', 3)], week('2026-03-09', 3)), '2026-03-18', MON).current).toBe(2);
  });
  test('a first week begun midweek cannot count against it', () => {
    expect(stats(habit({ type: 'weekly', times: 5 }, '2026-03-06'), marks(['2026-03-06']), '2026-03-09', MON).recent).toBeNull();
  });
  test('respects the chosen first day of the week', () => {
    const m = marks(['2026-03-06', '2026-03-07', '2026-03-08']); // Friday to Sunday
    expect(stats(three, m, '2026-03-09', 1).best).toBe(1);
    expect(stats(three, m, '2026-03-09', 0).best).toBe(0);
  });
});

describe('what today still wants', () => {
  test('day habits only when due and not skipped', () => {
    const mwf = habit({ type: 'days', days: [1, 3, 5] }, '2026-03-02');
    expect(isWanted(mwf, marks([]), '2026-03-02', MON)).toBe(true);
    expect(isWanted(mwf, marks([]), '2026-03-03', MON)).toBe(false);
    expect(isWanted(mwf, marks([], ['2026-03-02']), '2026-03-02', MON)).toBe(false);
  });
  test('weekly habits until the goal is met', () => {
    const two = habit({ type: 'weekly', times: 2 }, '2026-03-02');
    expect(isWanted(two, marks(['2026-03-02']), '2026-03-04', MON)).toBe(true);
    expect(isWanted(two, marks(['2026-03-02', '2026-03-03']), '2026-03-04', MON)).toBe(false);
  });
});

describe('changing a schedule', () => {
  test('keeps the past as it was', () => {
    const h = habit(daily, '2026-03-02');
    const changed = { ...h, schedules: changeSchedule(h, { type: 'days', days: [1] }, '2026-03-06') };
    expect(stats(changed, marks([...range('2026-03-02', 4), '2026-03-09']), '2026-03-10', MON).current).toBe(5);
    // The days that were missed under the old schedule stay missed.
    expect(stats(changed, marks(['2026-03-02', '2026-03-09']), '2026-03-10', MON).current).toBe(1);
  });
  test('several edits in a day leave one change, and undoing leaves none', () => {
    const h = habit(daily, '2026-03-02');
    const once = { ...h, schedules: changeSchedule(h, { type: 'weekly', times: 2 }, '2026-03-06') };
    expect(changeSchedule(once, { type: 'weekly', times: 4 }, '2026-03-06')).toHaveLength(2);
    expect(changeSchedule(once, daily, '2026-03-06')).toEqual(h.schedules);
  });
  test('editing on the first day replaces the schedule', () => {
    const h = habit(daily, '2026-03-02');
    expect(changeSchedule(h, { type: 'weekly', times: 2 }, '2026-03-02')).toEqual([{ from: '2026-03-02', schedule: { type: 'weekly', times: 2 } }]);
  });
  test('switching between days and weeks starts a new streak', () => {
    const h = habit(daily, '2026-03-02');
    const changed = { ...h, schedules: changeSchedule(h, { type: 'weekly', times: 1 }, '2026-03-16') };
    expect(stats(changed, marks([...range('2026-03-02', 14), '2026-03-17']), '2026-03-18', MON)).toMatchObject({ unit: 'week', current: 1, best: 1 });
  });
});
