export const parts = { scroller: '[data-start-scroll]' };

// It opens a little down its list, so the bar shows the colour it takes over one that scrolled.
export function startScrolled({ scroller }) {
  requestAnimationFrame(() => scroller.scrollTo(0, 120));
}
