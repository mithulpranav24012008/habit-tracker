import { type Day, addDays, weekday } from './days';
import { type Habit, currentSchedule } from './habits';

const CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const escape = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

/** Lines longer than 75 bytes are folded, without splitting a character (RFC 5545, 3.1). */
function fold(line: string): string {
  const out: string[] = [];
  let current = '';
  let size = 0;
  for (const char of line) {
    const bytes = new TextEncoder().encode(char).length;
    if (size + bytes > 74) { out.push(current); current = ''; size = 0; }
    current += char;
    size += bytes;
  }
  return [...out, current].join('\r\n ');
}

/**
 * Repeating reminders for every habit that has a time. Times carry no zone on purpose, so "8:30"
 * stays 8:30 where the user is, through clock changes and travel.
 */
export function toCalendar(habits: readonly Habit[], today: Day, now: Date): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const events = habits.filter((h) => h.remindAt && !h.archived).flatMap((h) => {
    const schedule = currentSchedule(h);
    let first = today;
    if (schedule.type === 'days') while (!schedule.days.includes(weekday(first))) first = addDays(first, 1);
    // A weekly goal has no fixed days, so it is offered every day.
    const rule = schedule.type === 'days' ? `FREQ=WEEKLY;BYDAY=${schedule.days.map((d) => CODES[d]).join(',')}` : 'FREQ=DAILY';
    return [
      'BEGIN:VEVENT', `UID:${h.id}@unbroken`, `DTSTAMP:${stamp}`,
      `DTSTART:${first.replaceAll('-', '')}T${h.remindAt!.replace(':', '')}00`, 'DURATION:PT10M', `RRULE:${rule}`,
      `SUMMARY:${escape(h.name)}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(h.name)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT',
    ];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Unbroken//Habit reminders//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
