import Dexie, { type Table } from 'dexie';
import { type Data, type Settings, readBackup, toBackup } from './backup';
import type { Day } from './days';
import { type Entry, type Habit, type Schedule, type Status, changeSchedule } from './habits';

class HabitDb extends Dexie {
  habits!: Table<Habit, string>;
  entries!: Table<Entry, [string, Day]>;
  settings!: Table<Settings & { id: 'app' }, 'app'>;
  constructor() {
    super('unbroken');
    this.version(1).stores({ habits: 'id, order', entries: '[habitId+day], habitId', settings: 'id' });
  }
}
export const db = new HabitDb();

function localWeekStart(): number {
  try {
    const locale = new Intl.Locale(navigator.language) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
    return (locale.getWeekInfo?.() ?? locale.weekInfo)!.firstDay % 7;
  } catch { return 1; }
}

export async function getSettings(): Promise<Settings> {
  const { dayEnd = 0, weekStart = localWeekStart(), theme = 'system' } = (await db.settings.get('app')) ?? {};
  return { dayEnd, weekStart, theme };
}
export const saveSettings = (change: Partial<Settings>) =>
  db.transaction('rw', db.settings, async () => { await db.settings.put({ ...(await getSettings()), ...change, id: 'app' }); });

export interface HabitInput { name: string; schedule: Schedule; remindAt: string | null }

export const addHabit = (input: HabitInput, today: Day) =>
  db.transaction('rw', db.habits, async () => {
    const last = await db.habits.orderBy('order').last();
    const id = crypto.randomUUID();
    await db.habits.add({
      id, name: input.name, remindAt: input.remindAt, createdOn: today, archived: false,
      order: (last?.order ?? -1) + 1, schedules: [{ from: today, schedule: input.schedule }],
    });
    return id;
  });

export const editHabit = (id: string, input: HabitInput, today: Day) =>
  db.transaction('rw', db.habits, async () => {
    const habit = await db.habits.get(id);
    if (!habit) throw new Error('This habit no longer exists.');
    await db.habits.put({ ...habit, name: input.name, remindAt: input.remindAt, schedules: changeSchedule(habit, input.schedule, today) });
  });

export const setArchived = (id: string, archived: boolean) => db.habits.update(id, { archived });

export async function setMark(habitId: string, day: Day, status: Status | null, today: Day) {
  if (day > today) return;
  if (status) await db.entries.put({ habitId, day, status });
  else await db.entries.delete([habitId, day]);
}

export const deleteHabit = (id: string) =>
  db.transaction('rw', db.habits, db.entries, async () => {
    await db.entries.where('habitId').equals(id).delete();
    await db.habits.delete(id);
  });

export async function exportBackup(now: Date): Promise<string> {
  return db.transaction('r', db.habits, db.entries, db.settings, async () =>
    toBackup({ habits: await db.habits.orderBy('order').toArray(), entries: await db.entries.toArray(), settings: await getSettings() }, now));
}

export { readBackup };

/** Replaces everything in one step: if any part fails, what was there before stays. */
export const restore = (data: Data) =>
  db.transaction('rw', db.habits, db.entries, db.settings, async () => {
    await Promise.all([db.habits.clear(), db.entries.clear(), db.settings.clear()]);
    await db.habits.bulkAdd(data.habits);
    await db.entries.bulkAdd(data.entries);
    await db.settings.put({ ...data.settings, id: 'app' });
  });
