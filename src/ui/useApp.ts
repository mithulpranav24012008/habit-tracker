import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import type { Settings } from '../lib/backup';
import { type Day, dayOf } from '../lib/days';
import { db, getSettings } from '../lib/db';
import type { Habit, Status } from '../lib/habits';

export type Marks = ReadonlyMap<string, ReadonlyMap<Day, Status>>;
export interface AppData { habits: Habit[]; marks: Marks; settings: Settings; today: Day }
export const NO_MARKS: ReadonlyMap<Day, Status> = new Map();

/** The current day, kept right while the app stays open past the end of a day. */
function useToday(dayEnd: number): Day {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, 20_000);
    document.addEventListener('visibilitychange', tick);
    addEventListener('focus', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); removeEventListener('focus', tick); };
  }, []);
  return dayOf(now, dayEnd);
}

export function useApp(): AppData | null {
  const habits = useLiveQuery(() => db.habits.orderBy('order').toArray(), []);
  const entries = useLiveQuery(() => db.entries.toArray(), []);
  const settings = useLiveQuery(getSettings, []);
  const today = useToday(settings?.dayEnd ?? 0);

  const marks = useMemo(() => {
    const all = new Map<string, Map<Day, Status>>();
    for (const e of entries ?? []) {
      let m = all.get(e.habitId);
      if (!m) all.set(e.habitId, (m = new Map()));
      m.set(e.day, e.status);
    }
    return all;
  }, [entries]);

  const theme = settings?.theme;
  useEffect(() => {
    if (!theme) return;
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme; else root.dataset.theme = theme;
    try { localStorage.setItem('theme', theme); } catch { /* only a faster first paint is lost */ }
  }, [theme]);

  return useMemo(() => (habits && entries && settings ? { habits, marks, settings, today } : null), [habits, entries, settings, marks, today]);
}
