export const parts = { scaffold: 'm-scaffold', button: 'm-extended-fab' };

// The button keeps only its icon while the list goes down, and has its label again on the way up.
export function shrinkButton({ scaffold, button }) {
  let last = 0;
  // The scaffold's own pane scrolls.
  scaffold.element.addEventListener('scroll', (event) => {
    const top = event.target.scrollTop;
    if (top > 0 && Math.abs(top - last) < 10) return;
    if (top > last) button.collapse();
    else button.expand();
    last = top;
  }, { capture: true, passive: true });
}
