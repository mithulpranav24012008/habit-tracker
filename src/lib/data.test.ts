import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, test } from 'vitest';
import { readBackup, toBackup } from './backup';
import { toCalendar } from './calendar';
import { addDays } from './days';
import { addHabit, db, deleteHabit, editHabit, exportBackup, restore, setMark } from './db';
import { type Habit, type Status, chain, dayShare, describeSchedule } from './habits';

const daily = { type: 'daily' } as const;
const base: Habit = { id: 'a', name: 'Read', createdOn: '2026-03-02', order: 0, archived: false, remindAt: null, schedules: [{ from: '2026-03-02', schedule: daily }] };
const m = (o: Record<string, Status>) => new Map(Object.entries(o));
const draw = (links: ReturnType<typeof chain>) => links.map((l) => `${l.left ? '-' : ' '}${{ done: 'X', skip: 's', missed: '.', off: 'o', open: '?' }[l.state]}${l.right ? '-' : ' '}`).join('');

describe('chain', () => {
  test('links done days, holds through skips and breaks on a miss', () => {
    const marks = m({ '2026-03-02': 'done', '2026-03-03': 'skip', '2026-03-04': 'done', '2026-03-06': 'done' });
    expect(draw(chain(base, marks, '2026-03-07', 1, '2026-03-02'))).toBe(' X--s--X  .  X  ? ');
  });
  test('runs through days off', () => {
    const h = { ...base, schedules: [{ from: '2026-03-02', schedule: { type: 'days' as const, days: [1, 3] } }] };
    expect(draw(chain(h, m({ '2026-03-02': 'done', '2026-03-04': 'done' }), '2026-03-05', 1, '2026-03-02'))).toBe(' X--o--X  o ');
  });
  test('continues from before the window', () => {
    const marks = m(Object.fromEntries(Array.from({ length: 10 }, (_, i) => [addDays('2026-03-02', i), 'done'])));
    expect(draw(chain(base, marks, '2026-03-11', 1, '2026-03-10'))).toBe('-X--X ');
  });
  test('a weekly habit breaks only over a week that fell short', () => {
    const h = { ...base, schedules: [{ from: '2026-03-02', schedule: { type: 'weekly' as const, times: 1 } }] };
    const kept = chain(h, m({ '2026-03-03': 'done', '2026-03-10': 'done' }), '2026-03-11', 1, '2026-03-02');
    expect(kept.filter((l) => l.state === 'missed')).toHaveLength(0);
    expect(kept.find((l) => l.day === '2026-03-06')).toMatchObject({ left: true, right: true });
    const broken = chain(h, m({ '2026-03-03': 'done', '2026-03-17': 'done' }), '2026-03-18', 1, '2026-03-02');
    expect(broken.find((l) => l.day === '2026-03-11')).toMatchObject({ state: 'missed', left: false });
  });
  test('shares of a day leave out skips and weekly goals not done', () => {
    const weekly = { ...base, id: 'b', schedules: [{ from: '2026-03-02', schedule: { type: 'weekly' as const, times: 2 } }] };
    const marks = new Map([['a', m({ '2026-03-02': 'done', '2026-03-04': 'skip' })]]);
    expect(dayShare([base, weekly], marks, '2026-03-02')).toEqual({ done: 1, due: 1 });
    expect(dayShare([base, weekly], marks, '2026-03-03')).toEqual({ done: 0, due: 1 });
    expect(dayShare([base, weekly], marks, '2026-03-04')).toBeNull();
  });
  test('describes schedules in words', () => {
    expect(describeSchedule({ type: 'days', days: [1, 2, 3, 4, 5] })).toBe('Weekdays');
    expect(describeSchedule({ type: 'days', days: [0, 3, 1] })).toBe('Mon, Wed, Sun');
    expect(describeSchedule({ type: 'days', days: [0] })).toBe('Sundays');
  });
});

describe('storage', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  test('adds, marks, edits and deletes without leftovers', async () => {
    const id = await addHabit({ name: 'Run', schedule: daily, remindAt: null }, '2026-03-02');
    await setMark(id, '2026-03-02', 'done', '2026-03-04');
    await setMark(id, '2026-03-02', 'skip', '2026-03-04');
    await setMark(id, '2026-03-05', 'done', '2026-03-04'); // future: ignored
    expect(await db.entries.toArray()).toEqual([{ habitId: id, day: '2026-03-02', status: 'skip' }]);
    await editHabit(id, { name: 'Run far', schedule: { type: 'weekly', times: 2 }, remindAt: '07:00' }, '2026-03-04');
    expect(await db.habits.get(id)).toMatchObject({ name: 'Run far', remindAt: '07:00', schedules: [{ from: '2026-03-02' }, { from: '2026-03-04' }] });
    await deleteHabit(id);
    expect([await db.habits.count(), await db.entries.count()]).toEqual([0, 0]);
  });
  test('a backup restores exactly what was saved', async () => {
    const id = await addHabit({ name: 'Läsa, "böcker"', schedule: { type: 'days', days: [1, 3] }, remindAt: '21:15' }, '2026-03-02');
    await setMark(id, '2026-03-02', 'done', '2026-03-04');
    const text = await exportBackup(new Date());
    const before = readBackup(text);
    await setMark(id, '2026-03-02', null, '2026-03-04');
    await restore(before);
    expect(readBackup(await exportBackup(new Date()))).toEqual(before);
    expect(await db.entries.count()).toBe(1);
  });
  test('a restore that fails keeps the old data', async () => {
    await addHabit({ name: 'Keep me', schedule: daily, remindAt: null }, '2026-03-02');
    await expect(restore({ habits: [base, base], entries: [], settings: { dayEnd: 0, weekStart: 1, theme: 'system' } })).rejects.toThrow();
    expect((await db.habits.toArray()).map((h) => h.name)).toEqual(['Keep me']);
  });
});

describe('reading backups', () => {
  const good = { habits: [base], entries: [{ habitId: 'a', day: '2026-03-02', status: 'done' as const }], settings: { dayEnd: 3, weekStart: 1, theme: 'dark' as const } };
  const broken = (change: (d: any) => void) => { const d = JSON.parse(toBackup(good, new Date(0))); change(d); return JSON.stringify(d); };
  test('refuses files that are damaged or not backups', () => {
    expect(() => readBackup('nope')).toThrow(/not a backup/);
    expect(() => readBackup('{}')).toThrow(/not an Unbroken backup/);
    expect(() => readBackup(broken((d) => { d.version = 2; }))).toThrow(/newer version/);
    expect(() => readBackup(broken((d) => { d.habits[0].schedules = []; }))).toThrow(/habit 1/);
    expect(() => readBackup(broken((d) => { d.habits[0].createdOn = '2026-02-31'; }))).toThrow(/habit 1/);
    expect(() => readBackup(broken((d) => { d.entries[0].habitId = 'ghost'; }))).toThrow(/marked day 1/);
    expect(() => readBackup(broken((d) => { d.habits.push(d.habits[0]); }))).toThrow(/share an id/);
  });
  test('drops anything it does not know', () => {
    expect(readBackup(broken((d) => { d.habits[0].extra = 1; d.settings.dayEnd = 99; }))).toEqual({ ...good, settings: { ...good.settings, dayEnd: 0 } });
  });
});

describe('calendar file', () => {
  test('repeats on the right days, from the next one, at local time', () => {
    const h: Habit = { ...base, name: 'Gym; legs, core', remindAt: '08:30', schedules: [{ from: '2026-03-02', schedule: { type: 'days', days: [1, 5] } }] };
    const ics = toCalendar([h, base, { ...h, id: 'z', archived: true }], '2026-03-03', new Date('2026-03-03T10:00:00Z'));
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics).toContain('DTSTART:20260306T083000\r\n');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,FR\r\n');
    expect(ics).toContain('DTSTAMP:20260303T100000Z');
    expect(ics).toContain('SUMMARY:Gym\\; legs\\, core');
  });
  test('folds long names by bytes', () => {
    const ics = toCalendar([{ ...base, name: 'é'.repeat(80), remindAt: '08:30' }], '2026-03-03', new Date(0));
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(ics.replaceAll('\r\n ', '')).toContain(`SUMMARY:${'é'.repeat(80)}`);
  });
});
