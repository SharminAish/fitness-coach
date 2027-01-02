import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { TABS, type Tab } from './Tabs';

const TIME = 680, EASE = 'cubic-bezier(.32, .72, .2, 1)';
const stillness = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Swiping must not start on these: the spinning figure has its own swipe, and dragging in a field moves the cursor. */
const OWN = 'canvas, input, dialog';

/**
 * Moves between the tabs, by a tap or by a swipe. One number, --at on the app, says where the strip of pages is: 0 is the
 * first tab, 1 the next, .5 is halfway. The pages and the glass are all placed by it in the styles, so they always move together.
 * The other page only exists while it can be seen.
 */
export function usePages(tab: Tab, show: (t: Tab) => void, running: boolean) {
  const app = useRef<HTMLDivElement>(null), turn = useRef(0), [other, setOther] = useState<Tab | null>(null);

  /** Lets go of the strip, so that it glides to a tab from wherever it is. */
  const glide = (to: number, time: number) => {
    const box = app.current!, mine = ++turn.current;
    box.style.setProperty('--move', stillness() ? '0s' : `${time}ms ${EASE}`);
    // The page that just appeared has to be in its starting place first, without gliding there.
    if (!box.classList.contains('moving')) box.classList.add('moving', 'dragging');
    void box.offsetWidth;
    box.classList.remove('dragging');
    box.style.setProperty('--at', String(to));
    const slides = [...box.querySelectorAll('.page')].flatMap((p) => p.getAnimations());
    void Promise.allSettled(slides.map((a) => a.finished)).then(() => {
      if (mine !== turn.current) return;
      box.classList.remove('moving'); setOther(null);
    });
  };
  const pick = (t: Tab) => {
    if (t === tab) return;
    flushSync(() => { setOther(tab); show(t); });
    if (!stillness()) app.current!.querySelector('.lens')?.animate([{ transform: 'none' }, { transform: 'scale(1.2, 1.16)', offset: .35 }, { transform: 'scale(.97, .98)', offset: .85 }, { transform: 'none' }], { duration: TIME, easing: EASE });
    glide(TABS.indexOf(t), TIME);
  };

  const latest = useRef({ tab, show });
  latest.current = { tab, show };
// Puts the strip in place when the tabs first show, and again after a workout.
  useLayoutEffect(() => { app.current!.style.setProperty('--at', String(TABS.indexOf(tab))); }, [running]);

  useEffect(() => {
    const box = app.current!, pages = box.querySelector<HTMLElement>('.pages');
    if (!pages) return; // a workout is running
    let from: { x: number; y: number } | null = null, held: { x: number; at: number } | null = null, at = 0, trail: { x: number; t: number }[] = [];
    /** Where the strip is right now, also in the middle of a glide. */
    const where = () => { const g = box.querySelector<HTMLElement>('.glass')!; return new DOMMatrix(getComputedStyle(g).transform).e / g.offsetWidth; };
    const start = (e: TouchEvent) => {
      if (held) return e.touches.length > 1 ? drop(null) : undefined;
      const t = e.touches[0];
      from = e.touches.length === 1 && !(e.target as Element).closest(OWN) ? { x: t.clientX, y: t.clientY } : null;
    };
    const move = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!held) {
        if (!from) return;
        const dx = t.clientX - from.x, dy = t.clientY - from.y;
        if (Math.hypot(dx, dy) < 10) return;
        at = where();
        // Mostly up or down is scrolling, and there is nothing to the left of Home or to the right of History.
        if (Math.abs(dx) < Math.abs(dy) * 1.3 || (dx < 0 ? at > .99 : at < .01)) { from = null; return; }
        held = { x: t.clientX, at }; trail = []; turn.current++;
        flushSync(() => setOther(TABS.find((x) => x !== latest.current.tab)!));
        box.classList.add('moving', 'dragging');
      }
      if (e.cancelable) e.preventDefault(); // no scrolling up or down until the finger lifts
      at = Math.min(1, Math.max(0, held.at - (t.clientX - held.x) / pages.offsetWidth));
      trail = [...trail.filter((p) => e.timeStamp - p.t < 90), { x: t.clientX, t: e.timeStamp }];
      box.style.setProperty('--at', String(at));
    };
    const drop = (e: TouchEvent | null) => {
      from = null;
      if (!held) return;
      held = null;
      if (e?.cancelable) e.preventDefault(); // or lifting the finger would press the button under it
      const now = latest.current, was = TABS.indexOf(now.tab), a = trail[0], b = trail.at(-1)!, late = !e || e.timeStamp - b.t > 90;
      const speed = late || b.t === a.t ? 0 : (a.x - b.x) / (b.t - a.t); // toward History is positive, in points per millisecond
      const to = !e ? was : Math.abs(speed) > .3 ? (speed > 0 ? 1 : 0) : Math.abs(at - was) > .4 ? 1 - was : was;
      if (to !== was) flushSync(() => { setOther(now.tab); now.show(TABS[to]); });
      glide(to, Math.max(300, TIME * Math.abs(to - at)));
    };
    const end = (e: TouchEvent) => drop(e), cancel = () => drop(null);
    pages.addEventListener('touchstart', start, { passive: true });
    pages.addEventListener('touchmove', move, { passive: false });
    pages.addEventListener('touchend', end);
    pages.addEventListener('touchcancel', cancel);
    return () => {
      turn.current++; box.classList.remove('moving', 'dragging'); setOther(null);
      pages.removeEventListener('touchstart', start); pages.removeEventListener('touchmove', move); pages.removeEventListener('touchend', end); pages.removeEventListener('touchcancel', cancel);
    };
  }, [running]);
  return { app, other, pick };
}
