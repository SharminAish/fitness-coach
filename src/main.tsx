import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Home } from './Home';
import { History } from './History';
import { Workout } from './Workout';
import { begin, reopen, toLog, type Session } from './session';
import { unlockSound } from './device';
import { loadChoice, loadLogs, loadSession, saveLogs, saveSession } from './storage';
import './style.css';

const ICONS = {
  home: 'M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z',
  history: 'M4.2 8.2A8.5 8.5 0 1 1 3.5 12M3.8 3.8v4.6h4.6M12 7.5V12l3 2'
};
type Tab = keyof typeof ICONS;

function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [now, setNow] = useState(() => new Date());
  const [logs, setLogs] = useState(loadLogs);
  const [session, setSession] = useState(() => reopen(loadSession(), Date.now()));
  const [saveFailed, setSaveFailed] = useState(false), [justFinished, setJustFinished] = useState(false);
  const keep = (s: Session | null) => { setSession(s); saveSession(s); };
  const save = () => {
    const next = [...logs, toLog(session!)];
    if (!saveLogs(next)) return setSaveFailed(true);
    setLogs(next); setNow(new Date()); setSaveFailed(false); setJustFinished(true); setTab('home'); keep(null);
  };
  useEffect(() => {
    // Keeps the date right when the app is reopened or left open past midnight.
    const tick = () => setNow(new Date());
    const id = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, []);
  if (session) return <div className="app"><Workout session={session} logs={logs} saveFailed={saveFailed} onChange={keep} onLeave={() => keep(null)} onSave={save} /></div>;
  return (
    <div className="app">
      {tab === 'home' ? <Home now={now} logs={logs} justFinished={justFinished} onStart={(key, mode, minutes) => { unlockSound(); setJustFinished(false); keep(begin(key, mode, logs, Date.now(), minutes, loadChoice().level)); }} /> : <History logs={logs} />}
      <nav aria-label="Main">
        {(Object.keys(ICONS) as Tab[]).map((t) => (
          <button key={t} aria-label={t === 'home' ? 'Home' : 'History'} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d={ICONS[t]} /></svg>
          </button>
        ))}
      </nav>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
