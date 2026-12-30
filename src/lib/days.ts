// A day is a calendar date such as "2026-03-08", with no time or zone. Day arithmetic is done on
// whole-day numbers, never on local midnights, so clock changes and travel cannot shift it.
export type Day = string;

const MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');

export function toNumber(day: Day): number {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d) / MS;
}

export function fromNumber(n: number): Day {
  return new Date(n * MS).toISOString().slice(0, 10);
}

export const addDays = (day: Day, n: number): Day => fromNumber(toNumber(day) + n);

/** 0 is Sunday, 6 is Saturday. 1 January 1970 was a Thursday. */
export const weekday = (day: Day): number => (((toNumber(day) + 4) % 7) + 7) % 7;

export const startOfWeek = (day: Day, weekStart: number): Day => addDays(day, -((weekday(day) - weekStart + 7) % 7));

/** The day a moment belongs to when days end at `dayEnd` o'clock (0 to 6) on the user's own clock. */
export function dayOf(now: Date, dayEnd: number): Day {
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return now.getHours() < dayEnd ? addDays(date, -1) : date;
}

export function isDay(value: unknown): value is Day {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && fromSafe(value) === value;
}
function fromSafe(value: string): string {
  const n = toNumber(value);
  return Number.isFinite(n) ? fromNumber(n) : '';
}

export function formatDay(day: Day, options: Intl.DateTimeFormatOptions, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(toNumber(day) * MS));
}
