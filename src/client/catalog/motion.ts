// What the examples' scripts add to the transitions of styles/component-pages.css, which see what is shown and hidden: what
// changes place, and what is written anew in an element that stays. With reduced motion both do nothing.
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Makes a change to what a place holds: each of its items glides from where it was to where it is now. */
export const glide = (items: Iterable<HTMLElement>, change: () => void) => {
  if (still()) return change();
  const before = [...items].filter(item => item.getClientRects().length).map(item => [item, item.getBoundingClientRect()] as const);
  change();
  for (const [item, was] of before) {
    const is = item.getBoundingClientRect();
    if (!is.width) continue;
    // In a stage the item is drawn at the stage's scale.
    const scale = is.width / item.offsetWidth || 1, x = (was.left - is.left) / scale, y = (was.top - is.top) / scale;
    if (Math.abs(x) > 1 || Math.abs(y) > 1) item.animate({ translate: [`${x}px ${y}px`, '0px 0px'] }, { duration: 400, easing: 'cubic-bezier(.2, 0, 0, 1)' });
  }
};

/** Fades in what an element shows now in the place of something else. */
export const appear = (...elements: Element[]) => {
  if (!still()) for (const element of elements) element.animate({ opacity: [0, 1] }, { duration: 350 });
};

/**
 * Opens or closes parts of a card together, one in the other's place: their heights change at one pace, so what stands
 * under them moves once, one way; what closes is gone before what opens is seen. Closed, a part is hidden at the end.
 */
export const unfold = (parts: Iterable<readonly [part: HTMLElement, open: boolean]>) => {
  const changing = [...parts].map(([part, open]) => {
    // Where it is, when it is still on its way.
    const style = getComputedStyle(part), from = part.hidden ? { height: 0, opacity: 0 } : { height: parseFloat(style.height), opacity: Number(style.opacity) };
    return { part, open, from };
  });
  for (const { part, open } of changing) {
    for (const running of part.getAnimations()) running.cancel();
    part.hidden = false;
    part.inert = !open;
  }
  const to = changing.map(({ part, open }) => (open ? parseFloat(getComputedStyle(part).height) : 0));
  changing.forEach(({ part, open, from }, index) => {
    if (still()) { part.hidden = !open; return; }
    part.animate({ opacity: [from.opacity, open ? 1 : 0] }, open ? { duration: 250, delay: 150, fill: 'backwards', easing: 'linear' } : { duration: 150, fill: 'forwards', easing: 'linear' });
    part.animate({ height: [`${from.height}px`, `${to[index]}px`], overflow: ['hidden', 'hidden'] }, { duration: 400, easing: 'cubic-bezier(.4, 0, .2, 1)' }).onfinish = () => {
      part.hidden = !open;
      for (const done of part.getAnimations()) done.cancel();
    };
  });
};
