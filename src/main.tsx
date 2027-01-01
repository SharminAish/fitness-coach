import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Home } from './Home';
import { History } from './History';
import { Workout } from './Workout';
import { begin, reopen, toLog, type Session } from './session';
import { giveFile, unlockSound } from './device';
import { copyOf, merge, mergeRuns, toFile, type Backup } from './copies';
import type { Run } from './runs';
import { addSettings, loadChoice, loadCopy, loadLogs, loadRuns, loadSession, loadSettings, saveCopy, saveLogs, saveRuns, saveSession } from './storage';
import { usePageSlide } from './slide';
import { Tabs, TABS, type Tab } from './Tabs';
import { keepUpdated } from './update';
import './style.css';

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
  const [copy, setCopy] = useState(loadCopy), [runs, setRuns] = useState(loadRuns);
  const keepRuns = (next: Run[]) => { const ok = saveRuns(next); if (ok) setRuns(next); return ok; };
  const keepCopy = (held: typeof logs, ran: Run[], at: number) => { const c = copyOf(held, ran, at, copy); saveCopy(c); setCopy(c); };
  const backUp = async () => {
    const t = Date.now(), d = new Date(t), name = `fitness-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const saved = await giveFile(toFile(logs, runs, loadSettings(), t), name);
    if (saved) keepCopy(logs, runs, t);
    return saved;
  };
  const restore = (b: Backup) => {
    const all = merge(logs, b.logs);
    if (!saveLogs(all)) return false;
    if (!keepRuns(mergeRuns(runs, b.runs))) { saveLogs(logs); return false; }
    addSettings(b.settings); setLogs(all); keepCopy(b.logs, b.runs, b.savedAt);
    return true;
  };
  useEffect(() => {
    // Keeps the date right when the app is reopened or left open past midnight.
    const tick = () => setNow(new Date());
    const id = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, []);
  const { pages, ghost, leave } = usePageSlide(TABS.indexOf(tab));
  if (session) return <div className="app"><Workout session={session} logs={logs} saveFailed={saveFailed} onChange={keep} onLeave={() => keep(null)} onSave={save} /></div>;
  return (
    <div className="app">
      <div className="pages" ref={pages}>
        {tab === 'home' ? <Home now={now} logs={logs} runs={runs} onRuns={keepRuns} justFinished={justFinished} copy={copy} onBackUp={backUp} onStart={(key, mode, minutes) => { unlockSound(); setJustFinished(false); keep(begin(key, mode, logs, Date.now(), minutes, loadChoice().level)); }} /> : <History now={now} logs={logs} onLogs={(next) => { const ok = saveLogs(next); if (ok) setLogs(next); return ok; }} runs={runs} copy={copy} onBackUp={backUp} onRestore={restore} />}
        <div className="ghost" ref={ghost} inert aria-hidden="true" />
      </div>
      <Tabs tab={tab} onPick={(t) => { if (t !== tab) { leave(); setTab(t); } }} />
    </div>
  );
}

keepUpdated();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
