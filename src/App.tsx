import { useEffect, useState } from 'react';
import { HabitPage } from './ui/HabitPage';
import { SettingsPage } from './ui/SettingsPage';
import { TodayPage } from './ui/TodayPage';
import { useApp } from './ui/useApp';

function useRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const update = () => { setHash(location.hash); scrollTo(0, 0); };
    addEventListener('hashchange', update);
    return () => removeEventListener('hashchange', update);
  }, []);
  return hash.replace(/^#\/?/, '').split('/');
}

export function App() {
  const app = useApp();
  const [view, id] = useRoute();
  return (
    <>
      <header className="bar">
        <a className="brand" href="#/">
          <svg viewBox="0 0 34 20" width="34" height="20" aria-hidden="true"><path d="M0 10h34" stroke="var(--link)" strokeWidth="4" /><circle cx="17" cy="10" r="8" fill="var(--accent)" /></svg>
          Unbroken
        </a>
        <nav aria-label="Main">
          <a href="#/" aria-current={view !== 'settings' ? 'page' : undefined}>Today</a>
          <a href="#/settings" aria-current={view === 'settings' ? 'page' : undefined}>Settings</a>
        </nav>
      </header>
      {!app ? <main className="page" aria-busy="true" />
        : view === 'settings' ? <SettingsPage app={app} />
        : view === 'habit' ? <HabitPage key={id} app={app} id={id ?? ''} />
        : <TodayPage app={app} />}
    </>
  );
}
