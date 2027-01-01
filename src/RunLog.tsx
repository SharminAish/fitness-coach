import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Calendar } from './Calendar';
import { blank, dateOf, dayOf, digits, length, longest, miles, pace, paceOf, problem, put, showDist, showTime, toDraft, toRun, type Draft, type Run } from './runs';
import { loadDraft, saveDraft } from './storage';

interface Props { now: Date; runs: Run[]; onRuns: (r: Run[]) => boolean }
type View = { at: 'form'; edit?: Run } | { at: 'calendar'; day?: string };

const Icon = ({ label, d, onClick }: { label: string; d: string; onClick: () => void }) =>
  <button className="icon" aria-label={label} onClick={onClick}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={d} /></svg></button>;
const CAL = 'M7 5.5h10a3 3 0 0 1 3 3V17a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8.5a3 3 0 0 1 3-3zM4 10h16M8.5 3.5v4M15.5 3.5v4', PLUS = 'M12 5.5v13M5.5 12h13', CLOSE = 'M6.5 6.5l11 11M17.5 6.5l-11 11';

/** The running figure on Home, and the window it opens. */
export function RunLog({ now, runs, onRuns }: Props) {
  const [view, setView] = useState<View | null>(null);
  const close = () => setView(null);
  return <>
    <button className="icon tool" aria-label="Log a run" onClick={() => setView({ at: 'form' })}>
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="15.6" cy="4.4" r="1.9" /><path d="M13.6 8.2 11 14l4 2.4-1.2 4.9M11 14l-2 4-4.6.2M13.6 8.2l2.6 3.3 3.3-.7M13.6 8.2 9.4 8.4l-2 3.2" /></svg>
    </button>
    {view?.at === 'form' && <Window key={view.edit?.id ?? 'new'} title={view.edit ? 'Edit run' : 'Log a run'} onClose={close} tools={<Icon label="See your runs" d={CAL} onClick={() => setView({ at: 'calendar' })} />}>
      <Form now={now} edit={view.edit} onSave={(r) => { const ok = onRuns(put(runs, r)); if (ok) setView({ at: 'calendar', day: r.day }); return ok; }}
        onDelete={() => { if (onRuns(runs.filter((r) => r.id !== view.edit!.id))) setView({ at: 'calendar', day: view.edit!.day }); }} />
    </Window>}
    {view?.at === 'calendar' && <Window key="calendar" title="Your runs" onClose={close} tools={<Icon label="Log a run" d={PLUS} onClick={() => setView({ at: 'form' })} />}>
      <Calendar now={now} logs={[]} runs={runs} start={view.day} runDay={(title, list) => <div className="rule">
        <p className="quiet small">{title}</p>
        {!list.length && <p className="only">No run</p>}
        {list.map((r) => <div key={r.id} className="run">
          <div className="row"><span>{miles(r)} mi in {length(r.secs)}, {r.whole ? 'ran it all' : 'took walk breaks'}</span><button className="quiet" onClick={() => setView({ at: 'form', edit: r })}>Edit</button></div>
          <p className="quiet small">{pace(r.secs, r.dist)} a mile{r.bpm ? `, heart rate ${r.bpm}` : ''}</p>
        </div>)}
      </div>} />
      <Mile best={longest(runs)} />
    </Window>}
  </>;
}

function Mile({ best }: { best: number }) {
  return (
    <div className="rule mile">
      <p className="row"><span>Longest run without walking</span><b>{best ? `${miles({ dist: best })} mi` : 'None yet'}</b></p>
      <span className="track"><i style={{ width: `${Math.min(100, best)}%`, background: 'var(--sand)' }} /></span>
      <p className="quiet small">1 mile</p>
    </div>
  );
}

/** A window over the page. The X, a tap outside and the Escape key all close it. */
function Window({ title, tools, onClose, children }: { title: string; tools: ReactNode; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null), down = useRef(false);
  useEffect(() => { const d = box.current!; d.showModal(); return () => d.close(); }, []);
  return (
    // Only a press that starts and ends outside closes it, so a slip off a field doesn't.
    <dialog ref={box} className="window" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onPointerDown={(e) => { down.current = e.target === box.current; }} onClick={(e) => { if (down.current && e.target === box.current) onClose(); }}>
      <section className="card">
        <div className="row bar-top"><h1 tabIndex={-1} autoFocus>{title}</h1><div className="row">{tools}<Icon label="Close" d={CLOSE} onClick={onClose} /></div></div>
        {children}
      </section>
    </dialog>
  );
}

/** A box where only digits are typed. The cursor stays at the end, like on a calculator. */
function Digits({ label, unit, value, show, max, hint, onChange }: { label: string; unit: string; value: string; show: (d: string) => string; max: number; hint: string; onChange: (d: string) => void }) {
  const box = useRef<HTMLInputElement>(null), text = show(value);
  const end = () => { const b = box.current!; b.setSelectionRange(b.value.length, b.value.length); };
  useLayoutEffect(() => { if (document.activeElement === box.current) end(); }, [text]);
  return (
    <label className="field"><span>{label}</span>
      <input ref={box} inputMode="numeric" autoComplete="off" enterKeyHint="done" placeholder={hint} value={text} onFocus={end} onClick={end} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} onChange={(e) => onChange(digits(e.target.value, value, max))} />
      <span className="quiet">{unit}</span>
    </label>
  );
}

function Form({ now, edit, onSave, onDelete }: { now: Date; edit?: Run; onSave: (r: Run) => boolean; onDelete: () => void }) {
  const [d, setD] = useState<Draft>(() => (edit ? toDraft(edit) : loadDraft() ?? blank(now))), [note, setNote] = useState<string | null>(null), [sure, setSure] = useState(false);
  const set = (p: Partial<Draft>) => { const next = { ...d, ...p }; setD(next); setNote(null); if (!edit) saveDraft(next.time || next.dist || next.bpm ? next : null); };
  const today = dayOf(now), yesterday = dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12)), on = dateOf(d.day), named = d.day === today ? 'Today' : d.day === yesterday ? 'Yesterday' : null;
  const date = on.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), speed = paceOf(d);
  const save = () => {
    const wrong = problem(d, new Date());
    if (wrong) return setNote(wrong);
    if (!onSave(toRun(d, Date.now(), edit?.id))) return setNote("The run couldn't be saved. Please try again.");
    if (!edit) saveDraft(null);
  };
  return <>
    <div className="fields">
      <label className="field"><span>Day</span>
        {/* The phone's own date picker lies unseen over the friendlier text. */}
        <span className="date"><span aria-hidden="true">{named ?? date}</span><input type="date" aria-label="Day" value={d.day} max={today} onChange={(e) => set({ day: e.target.value || today })} /></span>
        <span className="quiet">{named ? date : on.toLocaleDateString('en-US', { weekday: 'short' })}</span>
      </label>
      <Digits label="Time" unit="min : sec" hint="0:00" value={d.time} show={showTime} max={5} onChange={(time) => set({ time })} />
      <Digits label="Distance" unit="miles" hint="0.00" value={d.dist} show={showDist} max={4} onChange={(dist) => set({ dist })} />
      <Digits label="Avg. Heart Rate" unit="BPM" hint="Optional" value={d.bpm} show={(x) => x} max={3} onChange={(bpm) => set({ bpm })} />
    </div>
    <p className="row pace" role="status">{note ? <span className="warn">{note}</span> : <><span className="quiet">Your pace</span><b>{speed ? `${speed} a mile` : '–'}</b></>}</p>
    <div className="switch"><button aria-pressed={d.whole} onClick={() => set({ whole: true })}>Ran it all</button><button aria-pressed={!d.whole} onClick={() => set({ whole: false })}>Took walk breaks</button></div>
    <button className="primary" onClick={save}>{edit ? 'Save changes' : 'Save run'}</button>
    {edit && <button className="text" onClick={() => (sure ? onDelete() : setSure(true))}>{sure ? 'Tap again to delete this run' : 'Delete run'}</button>}
  </>;
}
