import { useEffect, useRef, type CSSProperties } from 'react';
import { SLIDE, stillness } from './slide';

const ICONS = {
  home: 'M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z',
  history: 'M4.2 8.2A8.5 8.5 0 1 1 3.5 12M3.8 3.8v4.6h4.6M12 7.5V12l3 2'
};
export type Tab = keyof typeof ICONS;
export const TABS = Object.keys(ICONS) as Tab[];
const Icon = ({ tab }: { tab: Tab }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={ICONS[tab]} /></svg>;

/** The bottom bar. A piece of glass slides to the chosen tab and enlarges whatever it passes over:
    it holds a bigger copy of the icons that moves the opposite way. */
export function Tabs({ tab, onPick }: { tab: Tab; onPick: (t: Tab) => void }) {
  const lens = useRef<HTMLSpanElement>(null), was = useRef(tab);
  useEffect(() => {
    if (was.current === tab) return;
    was.current = tab;
    // Swells as it sets off, then settles by dipping just under its real size.
    if (!stillness()) lens.current?.animate([{ transform: 'none' }, { transform: 'scale(1.2, 1.16)', offset: .35 }, { transform: 'scale(.97, .98)', offset: .85 }, { transform: 'none' }], SLIDE);
  }, [tab]);
  return (
    <nav aria-label="Main">
      <div className="rail" style={{ '--at': TABS.indexOf(tab), '--move': `${SLIDE.duration}ms ${SLIDE.easing}` } as CSSProperties}>
        {TABS.map((t) => <button key={t} aria-label={t === 'home' ? 'Home' : 'History'} aria-current={tab === t ? 'page' : undefined} onClick={() => onPick(t)}><Icon tab={t} /></button>)}
        <span className="glass" aria-hidden="true"><span ref={lens} className="lens"><span className="under">{TABS.map((t, i) => <span key={t} style={{ '--i': i } as CSSProperties}><Icon tab={t} /></span>)}</span></span></span>
      </div>
    </nav>
  );
}
