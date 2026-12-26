// A change of light and dark, drawn in step. Material's components animate their colours for a hover, a press or a
// scroll, each at its own pace (100ms an icon button, 300ms the app bar), and text not at all: left alone, a change
// of mode moves every part at another speed. Here every colour is at its end at once, and the old picture fades into
// the new one, whole. Without view transitions, or with reduced motion, the change is immediate, still in step.

const COLOUR = /color|^(background|fill|stroke|box-shadow)/;

/** The document's roots, its shadow roots included, and those of the frames it can read (a device's own window). */
function rootsOf(doc: Document): (Document | ShadowRoot)[] {
  const roots: (Document | ShadowRoot)[] = [doc];
  for (let i = 0; i < roots.length; i++) for (const element of roots[i]!.querySelectorAll('*')) {
    if (element.shadowRoot) roots.push(element.shadowRoot);
    if (element.localName === 'iframe') { const inner = (element as HTMLIFrameElement).contentDocument; if (inner) roots.push(...rootsOf(inner)); }
  }
  return roots;
}

/** Ends every colour's transition. A parent's end starts one in a child that inherits it: again until none is left. */
function settle(): void {
  const roots = rootsOf(document);
  for (let pass = 0; pass < 10; pass++) {
    const moving = roots.flatMap(root => root.getAnimations?.() ?? []).filter(animation => COLOUR.test((animation as CSSTransition).transitionProperty ?? ''));
    if (!moving.length) return;
    for (const animation of moving) animation.finish();
  }
}

let running = 0;

/** Runs `change`, which switches the mode of the page or of a part of it, and fades from the old picture to the new. */
export function inStep(change: () => void): void {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    change();
    settle();
    // What follows the change from an observer (a frame's document).
    queueMicrotask(settle);
    return;
  }
  const root = document.documentElement;
  running++;
  root.dataset.modeFading = '';
  const transition = document.startViewTransition(async () => {
    change();
    await Promise.resolve();
    settle();
  });
  // A newer one skips this one's fade, never its change.
  void transition.ready.catch(() => {});
  void transition.finished.catch(() => {}).finally(() => { if (!--running) delete root.dataset.modeFading; });
}
