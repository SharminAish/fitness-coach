import { useEffect, useRef, useState } from 'react';
import { notCopied, readFile, remind, runsNotCopied, type Backup as Copy, type LastCopy } from './copies';
import { loadDismissed, saveDismissed } from './storage';
import { combine, type WorkoutLog } from './plan';
import type { Run } from './runs';
import { Chevron, shortDate } from './bits';

const many = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
/** "3 workouts and 1 run", leaving out whatever there is none of. */
const both = (w: number, r: number) => [w && many(w, 'workout'), r && many(r, 'run')].filter(Boolean).join(' and ');
const SORRY = "The copy couldn't be saved. Please try again.";
type Save = () => Promise<boolean>;
interface Shared { logs: WorkoutLog[]; runs: Run[]; copy: LastCopy | null; onBackUp: Save }

/** Runs a save once at a time and turns its result into a short message. */
function useSave(onBackUp: Save) {
  const [busy, setBusy] = useState(false), [note, setNote] = useState('');
  const save = async () => {
    if (busy) return;
    setBusy(true); setNote('');
    try { if (await onBackUp()) setNote('Copy saved.'); } catch { setNote(SORRY); } finally { setBusy(false); }
  };
  return { busy, note, save, setNote };
}

/** The line on Home that shows up at most once a week. */
export function Reminder({ now, logs, runs, copy, onBackUp }: Shared & { now: Date }) {
  const [dismissed, setDismissed] = useState(loadDismissed), { busy, note, save } = useSave(onBackUp);
  const due = remind(logs, runs, copy, dismissed, now.getTime()), n = both(combine(notCopied(logs, copy)).length, runsNotCopied(runs, copy).length);
  if (!due) return note && note !== SORRY ? <p className="nudge" role="status">{note}</p> : null;
  const later = () => { const t = Date.now(); saveDismissed(t); setDismissed(t); };
  return (
    <div className="nudge" data-hold={busy || undefined}>
      <span role="status">{note || (copy ? `${n} since your last backup` : `${n} not backed up yet`)}</span>
      <button className="go" disabled={busy} onClick={save}>Save a copy</button>
      <button className="icon" aria-label="Not now" onClick={later}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg></button>
    </div>
  );
}

/** Save and restore, at the bottom of History. */
export function Backup({ logs, runs, copy, onBackUp, onRestore }: Shared & { onRestore: (b: Copy) => boolean }) {
  const [open, setOpen] = useState(!logs.length && !runs.length), [found, setFound] = useState<Copy | null>(null);
  const { busy, note, save, setNote } = useSave(onBackUp), picker = useRef<HTMLInputElement>(null), box = useRef<HTMLElement>(null), moved = useRef(false);
  // It sits at the bottom of the page, so bring what just opened into view.
  useEffect(() => { if (moved.current) box.current?.scrollIntoView({ block: 'nearest' }); moved.current = true; }, [open, found, note]);
  const freshRuns = (found?.runs ?? []).filter((r) => !runs.some((x) => x.id === r.id)).length, waiting = [combine(notCopied(logs, copy)).length, runsNotCopied(runs, copy).length] as const, alone = waiting[0] + waiting[1] === 1, held = combine(found?.logs ?? []), circuits = held.filter((l) => l.key === 'circuit').length;
  const have = new Set(logs.map((l) => l.finishedAt)), fresh = combine((found?.logs ?? []).filter((l) => !have.has(l.finishedAt))).length;
  const pick = () => { setNote(''); picker.current?.click(); };
  const read = async (file: File | undefined) => {
    if (!file) return;
    let got: Copy | string;
    try { got = readFile(await file.text()); } catch { got = "That file couldn't be opened. Nothing was changed."; }
    if (typeof got === 'string') { setFound(null); setNote(got); } else setFound(got);
  };
  const restore = () => {
    const ok = onRestore(found!);
    setNote(!ok ? "There wasn't room to save these workouts. Nothing was changed." : fresh + freshRuns ? `${both(fresh, freshRuns)} restored.` : 'Everything in that copy was already here.');
    setFound(null);
  };
  return (
    <section ref={box} className="card slim" data-hold={open || undefined}>
      <button className="fold row" aria-expanded={open} onClick={() => setOpen(!open)}>
        <h2>Backup</h2><span className="quiet">{copy ? `Last copy ${shortDate(copy.at)}` : 'No copy yet'}<Chevron /></span>
      </button>
      {/* No file type filter: iPhones can grey out the right file. */}
      <input ref={picker} type="file" hidden aria-label="Backup file" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} />
      {open && (found ? <div className="inside">
        <p>This copy is from <b>{new Date(found.savedAt).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</b>.</p>
        <ul className="list facts">
          <li><div><span>Workouts</span><span>{held.length - circuits}</span></div></li>
          {circuits > 0 && <li><div><span>AMRAP Circuits</span><span>{circuits}</span></div></li>}
          {found.runs.length > 0 && <li><div><span>Runs</span><span>{found.runs.length}</span></div></li>}
          <li><div><span>Not on this phone yet</span><span>{fresh + freshRuns}</span></div></li>
        </ul>
        {found.unreadable > 0 && <p>{many(found.unreadable, 'entry').replace('entrys', 'entries')} in this file can't be read and will be left out.</p>}
        <button className="primary" onClick={restore}>Restore</button>
        <div className="split"><button className="outline" onClick={pick}>Choose another file</button><button className="outline" onClick={() => setFound(null)}>Cancel</button></div>
        <p className="quiet small">This only adds what's missing. Nothing already on this phone is removed.</p>
      </div> : <div className="inside">
        {note && <p role="status">{note}</p>}
        {logs.length + runs.length > 0 && <>
          <p>{waiting[0] + waiting[1] ? `${both(...waiting)} ${alone ? "isn't" : "aren't"} in a copy yet.` : 'Everything is in your last copy.'}</p>
          <button className="primary" disabled={busy} onClick={save}>Save a copy</button>
        </>}
        <button className="outline" onClick={pick}>Restore from a copy</button>
        <p className="quiet small">{logs.length + runs.length ? "Your phone asks where to put the file. Pick Save to Files, then iCloud Drive, so it's safe even if you lose the phone." : 'Had the app before? Choose the backup file you saved.'}</p>
      </div>)}
    </section>
  );
}
