import { useMemo, useState } from 'react';
import { type Day, addDays, formatDay, isDay } from '../lib/days';
import { deleteHabit, editHabit, setArchived, setMark } from '../lib/db';
import { type DayState, chain, currentSchedule, describeSchedule, stats } from '../lib/habits';
import { Dialog } from './Dialog';
import { HabitForm } from './HabitForm';
import { YearMap } from './YearMap';
import { type AppData, NO_MARKS } from './useApp';

const WORDS: Record<DayState, string> = { done: 'done', skip: 'skipped', missed: 'missed', off: 'not marked', open: 'not done yet' };
const CHOICES = [['done', 'Done'], ['skip', 'Skipped'], [null, 'Not marked']] as const;

export function HabitPage({ app, id }: { app: AppData; id: string }) {
  const { today, settings } = app;
  const habit = app.habits.find((h) => h.id === id);
  const marks = app.marks.get(id) ?? NO_MARKS;
  const [picked, setPicked] = useState<Day | null>(null);
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null);
  const states = useMemo(() => new Map(habit ? chain(habit, marks, today, settings.weekStart, addDays(today, -371)).map((l) => [l.day, l.state]) : []), [habit, marks, today, settings.weekStart]);
  if (!habit) return <main className="page"><h1>This habit is gone</h1><p className="lede">It may have been deleted. <a href="#/">Back to today</a></p></main>;

  const s = stats(habit, marks, today, settings.weekStart);
  const day = picked && picked <= today ? picked : today;
  const units = (n: number) => <small>{n === 1 ? s.unit : `${s.unit}s`}</small>;
  const mark = marks.get(day) ?? null;

  return (
    <main className="page">
      <a className="back" href="#/">Back to today</a>
      <div className="head">
        <div><h1>{habit.name}</h1><p className="lede">{describeSchedule(currentSchedule(habit))}{habit.remindAt && `, reminder at ${habit.remindAt}`}{habit.archived && '. Archived'}</p></div>
        <button type="button" className="button" onClick={() => setOpen('edit')}>Edit</button>
      </div>

      <dl className="figures">
        <div><dt>Current streak</dt><dd>{s.current} {units(s.current)}</dd></div>
        <div><dt>Longest streak</dt><dd>{s.best} {units(s.best)}</dd></div>
        <div><dt>{s.unit === 'week' ? 'Kept, last 4 weeks' : 'Kept, last 30 days'}</dt><dd>{s.recent ? <>{s.recent.kept} <small>of {s.recent.of}</small></> : <span className="dash" aria-label="nothing yet">–</span>}</dd></div>
        <div><dt>Done in total</dt><dd>{s.total.toLocaleString()} <small>{s.total === 1 ? 'time' : 'times'}</small></dd></div>
      </dl>

      <section className="panel" aria-labelledby="map">
        <div className="panel-head"><h2 id="map">The last year</h2></div>
        <YearMap
          today={today} weekStart={settings.weekStart} selected={day} onPick={setPicked}
          label={`${habit.name} over the last year. Longest streak ${s.best} ${s.unit}s.`}
          level={(d) => { const state = states.get(d); return state === 'done' ? 1 : state === 'skip' ? 'skip' : state === 'missed' ? 0 : null; }}
          describe={(d) => WORDS[states.get(d) ?? 'off']}
          legend={<><span><i data-level="4" />Done</span><span><i data-level="skip" />Skipped</span><span><i data-level="0" />Missed</span><span><i data-level="none" />Not expected</span></>}
        />
        <div className="editor">
          <label htmlFor="day">Change a day</label>
          <input id="day" type="date" value={day} max={today} onChange={(e) => { if (isDay(e.target.value) && e.target.value <= today) setPicked(e.target.value); }} />
          <div className="segments" role="group" aria-label={`Mark ${formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}`}>
            {CHOICES.map(([value, label]) => (
              <button key={label} type="button" aria-pressed={mark === value} onClick={() => setMark(habit.id, day, value, today)}>{label}</button>
            ))}
          </div>
        </div>
      </section>

      <div className="end">
        <button type="button" className="button" onClick={() => setArchived(habit.id, !habit.archived)}>{habit.archived ? 'Bring back' : 'Archive'}</button>
        <button type="button" className="button danger" onClick={() => setOpen('delete')}>Delete</button>
        <p className="note">Archiving hides a habit and keeps its history.</p>
      </div>

      {open === 'edit' && <HabitForm title="Edit habit" action="Save" habit={habit} onClose={() => setOpen(null)} onSave={(input) => editHabit(habit.id, input, today)} />}
      {open === 'delete' && (
        <Dialog title={`Delete ${habit.name}?`} onClose={() => setOpen(null)}>
          <p>This removes the habit and all {marks.size === 1 ? 'of its 1 marked day' : `${marks.size} of its marked days`}. It cannot be undone.</p>
          <div className="actions">
            <button type="button" className="button" autoFocus onClick={() => setOpen(null)}>Keep it</button>
            <button type="button" className="button danger" onClick={async () => { await deleteHabit(habit.id); location.hash = '#/'; }}>Delete habit</button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
