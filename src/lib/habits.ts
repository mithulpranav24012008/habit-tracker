import { type Day, addDays, startOfWeek, weekday } from './days';

export type Schedule =
  | { type: 'daily' }
  | { type: 'days'; days: number[] } // 0 is Sunday
  | { type: 'weekly'; times: number };

export type Status = 'done' | 'skip';

export interface Habit {
  id: string;
  name: string;
  createdOn: Day;
  order: number;
  archived: boolean;
  /** Reminder time such as "08:30", used only for the calendar file. */
  remindAt: string | null;
  /** Oldest first. Kept as history so that editing a schedule never rewrites past streaks. */
  schedules: { from: Day; schedule: Schedule }[];
}

export interface Entry { habitId: string; day: Day; status: Status }

/** Daily habits count days, chosen-day habits count times, weekly habits count weeks. */
export type Unit = 'day' | 'time' | 'week';

export interface Stats {
  unit: Unit;
  current: number;
  best: number;
  total: number;
  /** Periods kept out of periods that have ended, over the last 30 days or 4 weeks. Null if none yet. */
  recent: { kept: number; of: number } | null;
}

export function scheduleOn(habit: Habit, day: Day): Schedule {
  let current = habit.schedules[0]!.schedule;
  for (const s of habit.schedules) if (s.from <= day) current = s.schedule;
  return current;
}

export const currentSchedule = (habit: Habit): Schedule => habit.schedules.at(-1)!.schedule;

const sameSchedule = (a: Schedule, b: Schedule) => JSON.stringify(a) === JSON.stringify(b);

/** Applies a new schedule from today on. Several edits on one day leave a single change. */
export function changeSchedule(habit: Habit, schedule: Schedule, today: Day): Habit['schedules'] {
  if (sameSchedule(currentSchedule(habit), schedule)) return habit.schedules;
  const kept = habit.schedules.filter((s) => s.from < today);
  if (!kept.length) return [{ from: habit.schedules[0]!.from, schedule }];
  if (sameSchedule(kept.at(-1)!.schedule, schedule)) return kept;
  return [...kept, { from: today, schedule }];
}

/** Whether a day-based habit is expected on this day. Weekly habits can be done on any day. */
export function isDue(habit: Habit, day: Day): boolean {
  const s = scheduleOn(habit, day);
  return s.type === 'days' ? s.days.includes(weekday(day)) : true;
}

/** Whether the habit still has a claim on this day: due and not skipped, or a weekly goal not yet met. */
export function isWanted(habit: Habit, marks: ReadonlyMap<Day, Status>, day: Day, weekStart: number): boolean {
  const mark = marks.get(day);
  if (mark === 'done') return true;
  if (mark === 'skip') return false;
  if (scheduleOn(habit, day).type !== 'weekly') return isDue(habit, day);
  const { done, target } = weekProgress(habit, marks, day, weekStart);
  return done < target;
}

type Outcome = 'kept' | 'missed' | 'neutral';

export function weekProgress(habit: Habit, marks: ReadonlyMap<Day, Status>, day: Day, weekStart: number) {
  const first = startOfWeek(day, weekStart);
  let done = 0;
  let skipped = 0;
  for (let i = 0; i < 7; i++) {
    const mark = marks.get(addDays(first, i));
    if (mark === 'done') done++;
    else if (mark === 'skip') skipped++;
  }
  const s = scheduleOn(habit, addDays(first, 6) < day ? day : addDays(first, 6));
  const times = s.type === 'weekly' ? s.times : 7;
  return { done, target: Math.max(0, times - skipped) };
}

/**
 * Streak rules:
 * - Daily and chosen-day habits count expected days. Weekly habits count weeks that met the goal.
 * - Days that are not expected never break a streak, and doing the habit then does not extend it.
 * - A skipped day neither extends nor breaks a streak. In a weekly habit it lowers that week's goal by one.
 * - Today and this week are still open, so they can extend a streak but not break it.
 * - Changing between day-based and weekly schedules starts a new streak, because the units differ.
 */
export function stats(habit: Habit, marks: ReadonlyMap<Day, Status>, today: Day, weekStart: number): Stats {
  const weekly = currentSchedule(habit).type === 'weekly';
  let total = 0;
  let start = habit.createdOn;
  for (const [day, status] of marks) {
    if (day > today) continue;
    if (status === 'done') total++;
    if (day < start) start = day;
  }
  // Only the latest run of schedules that share this unit counts.
  for (let i = habit.schedules.length - 1; i > 0; i--) {
    if ((habit.schedules[i - 1]!.schedule.type === 'weekly') !== weekly) {
      if (habit.schedules[i]!.from > start) start = habit.schedules[i]!.from;
      break;
    }
  }

  const outcomes: Outcome[] = []; // periods that have ended, oldest first
  let open: Outcome = 'neutral';
  if (weekly) {
    const thisWeek = startOfWeek(today, weekStart);
    const firstWeek = startOfWeek(start, weekStart);
    for (let w = firstWeek; w <= thisWeek; w = addDays(w, 7)) {
      const { done, target } = weekProgress(habit, marks, w, weekStart);
      const outcome: Outcome = target === 0 && done === 0 ? 'neutral' : done >= target ? 'kept' : 'missed';
      if (w === thisWeek) open = outcome;
      // A habit that began midweek did not have a fair chance at its first week.
      else outcomes.push(w === firstWeek && start > w && outcome === 'missed' ? 'neutral' : outcome);
    }
  } else {
    for (let day = start; day <= today; day = addDays(day, 1)) {
      if (!isDue(habit, day)) continue;
      const mark = marks.get(day);
      const outcome: Outcome = mark === 'done' ? 'kept' : mark === 'skip' ? 'neutral' : 'missed';
      if (day === today) open = outcome;
      else outcomes.push(outcome);
    }
  }

  let current = 0;
  let best = 0;
  for (const o of [...outcomes, open === 'missed' ? 'neutral' : open]) {
    if (o === 'kept') best = Math.max(best, ++current);
    else if (o === 'missed') current = 0;
  }

  // Count back over calendar time, not over expected days, so the window means the same for every habit.
  let recent: Stats['recent'] = null;
  const ended: Outcome[] = weekly ? outcomes.slice(-4) : [];
  if (!weekly) {
    for (let i = 30; i >= 1; i--) {
      const day = addDays(today, -i);
      if (day < start || !isDue(habit, day)) continue;
      const mark = marks.get(day);
      ended.push(mark === 'done' ? 'kept' : mark === 'skip' ? 'neutral' : 'missed');
    }
  }
  const judged = ended.filter((o) => o !== 'neutral');
  if (judged.length) recent = { kept: judged.filter((o) => o === 'kept').length, of: judged.length };

  const type = currentSchedule(habit).type;
  return { unit: type === 'weekly' ? 'week' : type === 'days' ? 'time' : 'day', current, best, total, recent };
}

/** What a day looks like in the chain. "off" was never expected, "open" is still to be decided. */
export type DayState = 'done' | 'skip' | 'missed' | 'off' | 'open';

export interface Link { day: Day; state: DayState; left: boolean; right: boolean }

/**
 * The days from `from` to today as links of a chain. `left` and `right` say whether the streak runs
 * through that side of the day, so a break is drawn exactly where the streak rules put one.
 */
export function chain(habit: Habit, marks: ReadonlyMap<Day, Status>, today: Day, weekStart: number, from: Day): Link[] {
  let start = habit.createdOn;
  for (const day of marks.keys()) if (day < start) start = day;
  const thisWeek = startOfWeek(today, weekStart);

  const stateOf = (day: Day): DayState => {
    const mark = marks.get(day);
    if (mark) return mark;
    if (day < start) return 'off';
    const schedule = scheduleOn(habit, day);
    if (schedule.type !== 'weekly') return !isDue(habit, day) ? 'off' : day === today ? 'open' : 'missed';
    if (day === today) return 'open';
    const week = startOfWeek(day, weekStart);
    if (week >= thisWeek || start > week) return 'off';
    const { done, target } = weekProgress(habit, marks, day, weekStart);
    return done >= target ? 'off' : 'missed';
  };

  // Look further back than asked, so a chain that began earlier is seen to continue.
  const first = from < start ? from : [addDays(from, -42), start].sort().at(-1)!;
  const days: { day: Day; state: DayState }[] = [];
  for (let day = first; day <= today; day = addDays(day, 1)) days.push({ day, state: stateOf(day) });

  const joined = new Array<boolean>(days.length).fill(false); // joined[i]: day i is linked to day i + 1
  let last = -1;
  days.forEach(({ state }, i) => {
    if (state === 'missed') last = -1;
    if (state !== 'done') return;
    if (last >= 0) joined.fill(true, last, i);
    last = i;
  });
  return days
    .map((d, i) => ({ ...d, left: i > 0 && joined[i - 1]!, right: joined[i]! }))
    .filter((d) => d.day >= from);
}

/** The share of what was expected on a day that got done, across habits. Null when nothing was expected. */
export function dayShare(habits: readonly Habit[], marks: ReadonlyMap<string, ReadonlyMap<Day, Status>>, day: Day) {
  let due = 0;
  let done = 0;
  for (const h of habits) {
    const mark = marks.get(h.id)?.get(day);
    if (mark === 'done') { due++; done++; }
    else if (!mark && day >= h.createdOn && scheduleOn(h, day).type !== 'weekly' && isDue(h, day)) due++;
  }
  return due ? { done, due } : null;
}

const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function describeSchedule(s: Schedule): string {
  if (s.type === 'daily') return 'Every day';
  if (s.type === 'weekly') return s.times === 1 ? 'Once a week' : s.times === 2 ? 'Twice a week' : `${s.times} times a week`;
  const key = [...s.days].sort().join('');
  if (key === '12345') return 'Weekdays';
  if (key === '06') return 'Weekends';
  if (s.days.length === 1) return `${NAMES[s.days[0]!]}s`;
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => s.days.includes(d)).map((d) => NAMES[d]!.slice(0, 3)).join(', ');
}
