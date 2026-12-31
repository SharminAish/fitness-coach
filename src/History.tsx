import type { WorkoutLog } from './plan';
import { clock } from './Workout';
import { describeLog, isFull, repsLabel } from './amrap';

const date = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** For now only the circuits. The full history is a later feature. */
export function History({ logs }: { logs: WorkoutLog[] }) {
  const done = logs.filter((l) => l.key === 'circuit').reverse(), others = logs.length - done.length;
  return (
    <main className="screen">
      <h1>History</h1>
      <section className="card">
        <h2>AMRAP Circuit</h2>
        {!done.length && <p className="quiet">Your circuits will show up here after your first circuit.</p>}
        {done.length > 0 && <ul className="scores">{done.map((l) => <li key={l.finishedAt}>
          <span>{date(l.finishedAt)}<br /><span className="quiet">{!l.amrap ? 'No clock' : isFull(l.amrap) ? `${l.amrap.minutes} min` : `Stopped at ${clock(l.amrap.seconds)} of ${l.amrap.minutes} min`}, {repsLabel(l.amrap?.level)} a circuit</span></span>
          <b>{describeLog(l)}</b>
        </li>)}</ul>}
      </section>
      <p className="quiet">{others ? `${others} other ${others === 1 ? 'workout is' : 'workouts are'} saved on this phone too. ` : ''}The full history and the backup file come later.</p>
    </main>
  );
}
