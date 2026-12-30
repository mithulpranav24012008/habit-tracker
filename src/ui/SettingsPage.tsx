import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { Data } from '../lib/backup';
import { toCalendar } from '../lib/calendar';
import { exportBackup, readBackup, restore, saveSettings, setArchived } from '../lib/db';
import { Dialog } from './Dialog';
import type { AppData } from './useApp';

function download(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const Section = ({ title, about, children }: { title: string; about: ReactNode; children: ReactNode }) => (
  <section className="setting"><div><h2>{title}</h2><p>{about}</p></div><div className="panel">{children}</div></section>
);
const plural = (n: number, one: string) => `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`;
const HOURS = ['Midnight', '1 am', '2 am', '3 am', '4 am', '5 am', '6 am'];

export function SettingsPage({ app }: { app: AppData }) {
  const { settings, habits, today } = app;
  const [kept, setKept] = useState<boolean | null>(null);
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const [pending, setPending] = useState<Data | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const reminders = habits.filter((h) => h.remindAt && !h.archived);
  const archived = habits.filter((h) => h.archived);
  const marked = [...app.marks.values()].reduce((n, m) => n + m.size, 0);
  useEffect(() => { navigator.storage?.persisted?.().then(setKept, () => setKept(null)); }, []);

  const choose = async (f: File | undefined) => {
    if (!f) return;
    setMessage(null);
    try { setPending(readBackup(await f.text())); } catch (e) { setMessage({ bad: true, text: (e as Error).message }); }
    if (file.current) file.current.value = '';
  };

  return (
    <main className="page settings">
      <div className="head"><h1>Settings</h1></div>

      <Section title="Your day" about="Up past midnight? Let the day end later, so late ticks count for the day you mean.">
        <div className="field">
          <label htmlFor="end">The day ends at</label>
          <select id="end" value={settings.dayEnd} onChange={(e) => saveSettings({ dayEnd: Number(e.target.value) })}>{HOURS.map((h, i) => <option key={h} value={i}>{h}</option>)}</select>
          <p className="hint">{settings.dayEnd ? `At ${settings.dayEnd === 1 ? '12:30' : `${settings.dayEnd - 1}:30`} am on a Tuesday, it is still Monday here.` : 'At 12:30 am on a Tuesday, it is already Tuesday here.'}</p>
        </div>
        <div className="field">
          <label htmlFor="week">The week starts on</label>
          <select id="week" value={settings.weekStart} onChange={(e) => saveSettings({ weekStart: Number(e.target.value) })}><option value={1}>Monday</option><option value={0}>Sunday</option><option value={6}>Saturday</option></select>
          <p className="hint">Weekly goals are counted over this week.</p>
        </div>
      </Section>

      <Section title="Appearance" about="System follows your device.">
        <div className="segments" role="group" aria-label="Theme">
          {(['system', 'light', 'dark'] as const).map((t) => <button key={t} type="button" aria-pressed={settings.theme === t} onClick={() => saveSettings({ theme: t })}>{t[0]!.toUpperCase() + t.slice(1)}</button>)}
        </div>
      </Section>

      <Section title="Reminders" about="Your calendar does the reminding, so it works while Unbroken is closed.">
        <p>{reminders.length ? `${plural(reminders.length, 'habit')} with a time: ${reminders.map((h) => `${h.name} at ${h.remindAt}`).join(', ')}.` : 'No habit has a reminder time yet. Add one by editing a habit.'}</p>
        <button type="button" className="button" disabled={!reminders.length} onClick={() => download('unbroken-reminders.ics', 'text/calendar', toCalendar(habits, today, new Date()))}>Download calendar file</button>
        <p className="hint">Open the file to add the reminders. After changing a time, download it again.</p>
      </Section>

      <Section title="Your data" about="Everything stays in this browser. Nobody else can see it, and nobody can recover it for you.">
        <p>{plural(habits.length, 'habit')} and {plural(marked, 'marked day')}.</p>
        <p className="hint">{kept ? 'This browser has agreed to keep your data.' : 'This browser may clear your data if you stay away. Safari can do so after seven days. Installing Unbroken on your home screen prevents that, and a backup protects you either way.'}</p>
        <div className="buttons">
          <button type="button" className="button" onClick={async () => download(`unbroken-${today}.json`, 'application/json', await exportBackup(new Date()))}>Download backup</button>
          <button type="button" className="button" onClick={() => file.current?.click()}>Restore from backup</button>
          <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={(e) => choose(e.target.files?.[0])} />
        </div>
        {message && <p className={message.bad ? 'error' : 'hint'} role="status">{message.text}</p>}
      </Section>

      {archived.length > 0 && (
        <Section title="Archived habits" about="Hidden from today, with their history kept.">
          <ul className="plain">{archived.map((h) => <li key={h.id}><a href={`#/habit/${h.id}`}>{h.name}</a><button type="button" className="text" aria-label={`Bring back ${h.name}`} onClick={() => setArchived(h.id, false)}>Bring back</button></li>)}</ul>
        </Section>
      )}

      {pending && (
        <Dialog title="Replace everything with this backup?" onClose={() => setPending(null)}>
          <p>The backup holds {plural(pending.habits.length, 'habit')} and {plural(pending.entries.length, 'marked day')}. It replaces the {plural(habits.length, 'habit')} and {plural(marked, 'marked day')} here now.</p>
          <div className="actions">
            <button type="button" className="button" autoFocus onClick={() => setPending(null)}>Cancel</button>
            <button type="button" className="button primary" onClick={async () => {
              try { await restore(pending); setMessage({ bad: false, text: 'Backup restored.' }); }
              catch { setMessage({ bad: true, text: 'The backup could not be restored. Nothing was changed.' }); }
              setPending(null);
            }}>Replace</button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
