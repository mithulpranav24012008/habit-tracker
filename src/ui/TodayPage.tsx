import { useMemo, useState } from 'react';
import { type Day, addDays, formatDay } from '../lib/days';
import { addHabit, setMark } from '../lib/db';
import { type Habit, type Link, type Unit, chain, currentSchedule, dayShare, describeSchedule, isWanted, stats, weekProgress } from '../lib/habits';
import { HabitForm } from './HabitForm';
import { YearMap } from './YearMap';
import { type AppData, NO_MARKS } from './useApp';

const SHOWN = 14;
export const span = (n: number, unit: Unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;
const WORDS = { done: 'done', skip: 'skipped', missed: 'missed', off: 'not marked', open: 'not done yet' } as const;

function ChainRow({ habit, app, from }: { habit: Habit; app: AppData; from: Day }) {
  const { today, settings } = app;
  const marks = app.marks.get(habit.id) ?? NO_MARKS;
  const links = useMemo(() => chain(habit, marks, today, settings.weekStart, from), [habit, marks, today, settings.weekStart, from]);
  const s = useMemo(() => stats(habit, marks, today, settings.weekStart), [habit, marks, today, settings.weekStart]);
  const schedule = currentSchedule(habit);
  const week = schedule.type === 'weekly' ? weekProgress(habit, marks, today, settings.weekStart) : null;
  const mark = marks.get(today);
  const wanted = isWanted(habit, marks, today, settings.weekStart);

  const cell = (l: Link) => {
    const isToday = l.day === today;
    return (
      <button
        key={l.day} type="button" data-state={l.state} data-today={isToday || undefined} data-quiet={(isToday && !wanted) || undefined} aria-pressed={l.state === 'done'}
        className={`day${l.left ? ' left' : ''}${l.right ? ' right' : ''}`}
        aria-label={`${habit.name}, ${isToday ? 'today' : formatDay(l.day, { weekday: 'long', day: 'numeric', month: 'long' })}: ${WORDS[l.state]}`}
        title={`${formatDay(l.day, { weekday: 'short', day: 'numeric', month: 'short' })}: ${WORDS[l.state]}`}
        onClick={() => setMark(habit.id, l.day, l.state === 'done' ? null : 'done', today)}
      >
        <span className="dot">{l.state === 'done' && isToday && <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7" /></svg>}</span>
      </button>
    );
  };

  return (
    <li className="row">
      <div className="who">
        <a href={`#/habit/${habit.id}`}>{habit.name}</a>
        <p>
          {week ? `${week.done} of ${week.target} this week` : describeSchedule(schedule)}
          {(mark === 'skip' || (mark !== 'done' && wanted)) && (
            <button type="button" className="text" onClick={() => setMark(habit.id, today, mark === 'skip' ? null : 'skip', today)}
              aria-label={mark === 'skip' ? `Undo skipping ${habit.name} today` : `Skip ${habit.name} today`}>
              {mark === 'skip' ? 'Skipped, undo' : 'Skip today'}
            </button>
          )}
        </p>
      </div>
      <div className="chain" role="group" aria-label={`${habit.name}, last ${SHOWN} days`}>{links.map(cell)}</div>
      <p className="streak"><strong>{s.current}</strong> {s.current === 1 ? s.unit : `${s.unit}s`}</p>
    </li>
  );
}

function headline(app: AppData, active: Habit[]) {
  const { today, settings } = app;
  let left = 0;
  let expected = 0;
  let stake: { name: string; current: number; unit: Unit } | null = null;
  for (const h of active) {
    const marks = app.marks.get(h.id) ?? NO_MARKS;
    if (!isWanted(h, marks, today, settings.weekStart)) continue;
    const weekly = currentSchedule(h).type === 'weekly';
    expected++;
    if (marks.get(today) === 'done') continue;
    left++;
    const s = stats(h, marks, today, settings.weekStart);
    // A weekly goal can wait for another day, so it is not what is at stake tonight.
    if (!weekly && s.current > 1 && s.current > (stake?.current ?? 0)) stake = { name: h.name, current: s.current, unit: s.unit };
  }
  const title = !expected ? 'Nothing left today' : !left ? 'All done today' : `${left} left today`;
  const note = stake ? `${stake.name} is on ${span(stake.current, stake.unit)}${stake.unit === 'time' ? ' in a row' : ''} and still open.` : left && left === expected ? 'Nothing ticked off yet.' : '';
  return { title, note };
}

export function TodayPage({ app }: { app: AppData }) {
  const [adding, setAdding] = useState(false);
  const { today, settings } = app;
  const active = useMemo(() => app.habits.filter((h) => !h.archived), [app.habits]);
  const from = addDays(today, 1 - SHOWN);
  const { title, note } = headline(app, active);
  const doneDays = useMemo(() => {
    const start = addDays(today, -364);
    let n = 0;
    for (const m of app.marks.values()) for (const [day, status] of m) if (status === 'done' && day >= start && day <= today) n++;
    return n;
  }, [app.marks, today]);

  const form = adding && (
    <HabitForm title="New habit" action="Add habit" onClose={() => setAdding(false)} onSave={async (input) => {
      await addHabit(input, today);
      // Asks the browser not to clear the data. Some browsers decide silently, others ask the user.
      void navigator.storage?.persist?.();
    }} />
  );

  if (!active.length) {
    return (
      <main className="page">
        <div className="head"><div><h1>Start your first chain</h1><p className="lede">{formatDay(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p></div></div>
        <section className="panel first">
          <div className="chain sample" aria-hidden="true">
            {(['done', 'done', 'done', 'skip', 'done', 'open'] as const).map((state, i) => (
              <span key={i} className={`day${i ? ' left' : ''}${i < 5 ? ' right' : ''}`} data-state={state} data-today={i === 5 || undefined}><span className="dot" /></span>
            ))}
          </div>
          <p>Each day you keep a habit adds a link. Skip a day when you need to and the chain holds. Miss one and it starts again.</p>
          <button type="button" className="button primary" onClick={() => setAdding(true)}>Add a habit</button>
          {app.habits.length > 0 && <p className="note">Your archived habits are in <a href="#/settings">Settings</a>.</p>}
        </section>
        {form}
      </main>
    );
  }

  return (
    <main className="page">
      <div className="head">
        <div>
          <h1>{title}</h1>
          <p className="lede">{formatDay(today, { weekday: 'long', day: 'numeric', month: 'long' })}. {note}</p>
        </div>
        <button type="button" className="button primary" onClick={() => setAdding(true)}>Add habit</button>
      </div>

      <section className="panel habits" aria-labelledby="habits">
        <div className="row labels">
          <h2 id="habits">Habits</h2>
          <div className="chain" aria-hidden="true">
            {Array.from({ length: SHOWN }, (_, i) => addDays(from, i)).map((d) => (
              <span key={d} data-today={d === today || undefined}>{d === today ? 'Today' : formatDay(d, { weekday: 'narrow' })}<small>{d === today ? '' : Number(d.slice(8))}</small></span>
            ))}
          </div>
          <p>Streak</p>
        </div>
        <ul>{active.map((h) => <ChainRow key={h.id} habit={h} app={app} from={from} />)}</ul>
      </section>

      <section className="panel" aria-labelledby="year">
        <div className="panel-head"><h2 id="year">Your year</h2><p>{doneDays.toLocaleString()} {doneDays === 1 ? 'time' : 'times'} done in the last 365 days</p></div>
        <YearMap
          today={today} weekStart={settings.weekStart} label={`All habits over the last year: done ${doneDays} times.`}
          level={(day) => { const s = dayShare(active, app.marks, day); return !s ? null : s.done / s.due; }}
          describe={(day) => { const s = dayShare(active, app.marks, day); return s ? `${s.done} of ${s.due} done` : 'nothing expected'; }}
          legend={<><span><i data-level="0" />None</span><span><i data-level="2" />Some</span><span><i data-level="4" />All</span></>}
        />
      </section>
      {form}
    </main>
  );
}
