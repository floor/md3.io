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
