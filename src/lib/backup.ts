import { type Day, isDay } from './days';
import type { Entry, Habit, Schedule } from './habits';

export interface Settings { dayEnd: number; weekStart: number; theme: 'system' | 'light' | 'dark' }
export interface Data { habits: Habit[]; entries: Entry[]; settings: Settings }

const FORMAT = 'unbroken-backup';

export const toBackup = (data: Data, savedAt: Date): string =>
  JSON.stringify({ format: FORMAT, version: 1, savedAt: savedAt.toISOString(), ...data }, null, 2);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 100;
export const isTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

function readSchedule(v: unknown): Schedule | null {
  if (!isObject(v)) return null;
  if (v.type === 'daily') return { type: 'daily' };
  if (v.type === 'weekly' && isInt(v.times, 1, 7)) return { type: 'weekly', times: v.times };
  if (v.type === 'days' && Array.isArray(v.days) && v.days.length && v.days.every((d) => isInt(d, 0, 6))) {
    return { type: 'days', days: [...new Set(v.days as number[])].sort() };
  }
  return null;
}

/** Reads a backup, checking every field, and rebuilds it so that nothing unexpected gets stored. */
export function readBackup(text: string): Data {
  let v: unknown;
  try { v = JSON.parse(text); } catch { throw new Error('This file is not a backup: it could not be read.'); }
  if (!isObject(v) || v.format !== FORMAT) throw new Error('This file is not an Unbroken backup.');
  if (v.version !== 1) throw new Error('This backup was made by a newer version of Unbroken.');
  if (!Array.isArray(v.habits) || !Array.isArray(v.entries)) throw new Error('This backup is damaged: its habits are missing.');

  const habits = v.habits.map((h: unknown, i): Habit => {
    const bad = new Error(`This backup is damaged: habit ${i + 1} is not complete.`);
    if (!isObject(h) || !isId(h.id) || typeof h.name !== 'string' || !h.name.trim() || !isDay(h.createdOn) || !Array.isArray(h.schedules)) throw bad;
    const schedules = h.schedules.map((s: unknown) => {
      const schedule = isObject(s) && isDay(s.from) ? readSchedule(s.schedule) : null;
      if (!schedule) throw bad;
      return { from: (s as { from: Day }).from, schedule };
    }).sort((a, b) => a.from.localeCompare(b.from));
    if (!schedules.length) throw bad;
    return {
      id: h.id, name: h.name.trim().slice(0, 80), createdOn: h.createdOn, order: Number.isFinite(h.order) ? (h.order as number) : i,
      archived: h.archived === true, remindAt: isTime(h.remindAt) ? h.remindAt : null, schedules,
    };
  });
  const ids = new Set(habits.map((h) => h.id));
  if (ids.size !== habits.length) throw new Error('This backup is damaged: two habits share an id.');

  const entries = v.entries.map((e: unknown, i): Entry => {
    if (!isObject(e) || !isId(e.habitId) || !ids.has(e.habitId) || !isDay(e.day) || (e.status !== 'done' && e.status !== 'skip')) {
      throw new Error(`This backup is damaged: marked day ${i + 1} is not valid.`);
    }
    return { habitId: e.habitId, day: e.day, status: e.status };
  });

  const s = isObject(v.settings) ? v.settings : {};
  return {
    habits, entries,
    settings: {
      dayEnd: isInt(s.dayEnd, 0, 6) ? s.dayEnd : 0,
      weekStart: isInt(s.weekStart, 0, 6) ? s.weekStart : 1,
      theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'system',
    },
  };
}
