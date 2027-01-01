import { useLayoutEffect, useRef } from 'react';

/** The glass on the tabs and the pages above it move together, so they share their timing. */
export const SLIDE = { duration: 680, easing: 'cubic-bezier(.32, .72, .2, 1)' };
export const stillness = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Slides one tab's page out while the next comes in beside it. Call `leave` right before switching: it takes a still copy
 * of the page being left, which then travels along as the other half of the strip.
 */
export function usePageSlide(index: number) {
  const pages = useRef<HTMLDivElement>(null), ghost = useRef<HTMLDivElement>(null);
  const left = useRef<{ copy: HTMLElement; scroll: number; at: number; index: number } | null>(null);
  const page = () => pages.current?.querySelector<HTMLElement>(':scope > .screen');
  const leave = () => {
    const el = page();
    if (!el || stillness()) return;
    // A cloned canvas comes out blank, so what was drawn on it is copied too.
    const copy = el.cloneNode(true) as HTMLElement, drawn = el.querySelectorAll('canvas');
    copy.querySelectorAll('canvas').forEach((c, i) => c.getContext('2d')?.drawImage(drawn[i], 0, 0));
    // Not 0 when the other tab is tapped halfway through a slide. Everything then turns around from where it is.
    left.current = { copy, scroll: el.scrollTop, at: new DOMMatrix(getComputedStyle(el).transform).e, index };
  };
  useLayoutEffect(() => {
    const was = left.current, el = page();
    left.current = null;
    if (!was || !el || !ghost.current || was.index === index) return;
    const box = ghost.current, side = Math.sign(index - was.index) * pages.current!.offsetWidth, x = (n: number) => ({ transform: `translateX(${n}px)` });
    box.replaceChildren(was.copy);
    was.copy.scrollTop = was.scroll;
    was.copy.animate([x(was.at), x(-side)], { ...SLIDE, fill: 'forwards' });
    el.animate([x(was.at + side), x(0)], SLIDE).onfinish = () => { if (box.firstChild === was.copy) box.replaceChildren(); };
  }, [index]);
  return { pages, ghost, leave };
}
