import { type FormEvent, useState } from 'react';
import { type HabitInput } from '../lib/db';
import { type Habit, type Schedule, currentSchedule } from '../lib/habits';
import { Dialog } from './Dialog';

const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']] as const;
const TYPES = [['daily', 'Every day'], ['days', 'Chosen days'], ['weekly', 'Times a week']] as const;

interface Props { title: string; action: string; habit?: Habit; onSave: (input: HabitInput) => Promise<unknown>; onClose: () => void }

export function HabitForm({ title, action, habit, onSave, onClose }: Props) {
  const initial = habit ? currentSchedule(habit) : null;
  const [name, setName] = useState(habit?.name ?? '');
  const [type, setType] = useState<Schedule['type']>(initial?.type ?? 'daily');
  const [days, setDays] = useState<number[]>(initial?.type === 'days' ? initial.days : [1, 3, 5]);
  const [times, setTimes] = useState(initial?.type === 'weekly' ? initial.times : 3);
  const [remindAt, setRemindAt] = useState(habit?.remindAt ?? '');
  const [error, setError] = useState<{ field: 'name' | 'days' | 'form'; text: string } | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError({ field: 'name', text: 'Give the habit a name.' }); document.getElementById('habit')?.focus(); return; }
    if (type === 'days' && !days.length) { setError({ field: 'days', text: 'Choose at least one day.' }); return; }
    const schedule: Schedule = type === 'daily' ? { type } : type === 'days' ? { type, days: [...days].sort() } : { type, times };
    try { await onSave({ name: name.trim(), schedule, remindAt: remindAt || null }); onClose(); }
    catch (err) { setError({ field: 'form', text: `It could not be saved. ${(err as Error).message}` }); }
  };
  const changesUnit = initial && (initial.type === 'weekly') !== (type === 'weekly');

  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="habit">Habit</label>
          <input id="habit" name="habit" value={name} maxLength={80} autoComplete="off" autoFocus onChange={(e) => { setName(e.target.value); setError(null); }}
            aria-invalid={error?.field === 'name' || undefined} aria-describedby={error?.field === 'name' ? 'error' : undefined} />
          {error?.field === 'name' && <p id="error" className="error" role="alert">{error.text}</p>}
        </div>

        <fieldset className="field">
          <legend>How often</legend>
          <div className="segments">
            {TYPES.map(([value, label]) => (
              <label key={value}><input type="radio" name="type" checked={type === value} onChange={() => { setType(value); setError(null); }} /><span>{label}</span></label>
            ))}
          </div>
          {type === 'days' && (
            <div className="weekdays">
              {DAYS.map(([d, label]) => (
                <label key={d}><input type="checkbox" checked={days.includes(d)} onChange={() => { setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d]); setError(null); }} /><span>{label}</span></label>
              ))}
            </div>
          )}
          {type === 'weekly' && (
            <div className="weekdays times">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <label key={n}><input type="radio" name="times" checked={times === n} onChange={() => setTimes(n)} aria-label={`${n} times a week`} /><span>{n}</span></label>
              ))}
            </div>
          )}
          {error?.field === 'days' && <p className="error" role="alert">{error.text}</p>}
          {habit && <p className="hint">{changesUnit ? 'This starts a new streak, because it is counted in ' + (type === 'weekly' ? 'weeks' : 'days') + ' from now on.' : 'A change applies from today. Past days stay as they were.'}</p>}
        </fieldset>

        <div className="field">
          {/* Shown only once wanted: an empty time field is a blank box in iPhone Safari. */}
          {remindAt ? (
            <>
              <label htmlFor="remind">Reminder time</label>
              <div className="inline">
                <input id="remind" type="time" value={remindAt} onChange={(e) => setRemindAt(e.target.value)} aria-describedby="remind-hint" />
                <button type="button" className="text" onClick={() => setRemindAt('')}>Remove</button>
              </div>
            </>
          ) : (
            <>
              <span className="label">Reminder</span>
              <button type="button" className="button" aria-describedby="remind-hint" onClick={() => setRemindAt('09:00')}>Set a time</button>
            </>
          )}
          <p className="hint" id="remind-hint">Goes to your calendar when you export reminders in Settings.</p>
        </div>

        {error?.field === 'form' && <p className="error" role="alert">{error.text}</p>}
        <div className="actions">
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="submit" className="button primary">{action}</button>
        </div>
      </form>
    </Dialog>
  );
}
