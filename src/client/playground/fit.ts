// A playground's figure fitted to its block. Also inlined in the page (FIRST_FIT, render.ts), so a figure the server
// has drawn is fitted and shown before any script loads: these two functions stand alone, with no import or outer name.

/**
 * Fits the block's figure: one wider than its block (a phone's screen in a row of two), or taller than a block given
 * its height by its place (At a glance, as tall as its points), is zoomed down. Room is kept on each side for the
 * icon buttons. Returns the figure's content, or null for a block without one.
 */
export function fitFigure(block: HTMLElement): HTMLElement | null {
  // On a phone the block's own padding is less than the buttons' (6px from the edge, 28px wide).
  const SIDE_ROOM = block.clientWidth < 400 ? 12 : 8;
  const value = block.querySelector<HTMLElement>(':scope > .property-value');
  // The figure's content, not its number: the number stays its size beside it.
  const content = value ? value.querySelector<HTMLElement>(':scope > :not(figcaption)') : block.querySelector<HTMLElement>(':scope > :not(.playground__corner):not(.playground__code):not(.playground__builder)');
  if (!content) return null;
  // A device stage places its device itself, by its camera (src/shared/device-stage.ts): nothing to fit.
  if (content.classList.contains('device-stage')) return content;
  content.style.zoom = '';
  const style = getComputedStyle(block);
  const box = content.getBoundingClientRect();
  // A set's value can stand out of its row: the set is as wide as what it holds.
  const held = content.classList.contains('playground__set') ? [...content.querySelectorAll('.property-value > *, .property-value > * > *')].map(node => node.getBoundingClientRect()).filter(rect => rect.width > 0) : [];
  // Nor does a value's box tell of a component wider than it: the set scrolls that far, past a button's target (4px).
  const over = content.scrollWidth - content.clientWidth > 8 ? content.scrollWidth : 0;
  const natural = { width: Math.max(over, Math.max(box.right, ...held.map(rect => rect.right)) - Math.min(box.left, ...held.map(rect => rect.left))), height: box.height };
  // What the figure adds beside its content: the number's column and the gap (its grid's first track), where it stands beside it.
  const grid = value ? getComputedStyle(value) : null;
  const tracks = grid ? grid.gridTemplateColumns.split(' ') : [];
  const around = grid && tracks.length > 1 ? (parseFloat(tracks[0] || '0') || 0) + (parseFloat(grid.columnGap) || 0) : 0;
  const room = block.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - around - SIDE_ROOM * 2;
  const roomTall = block.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  // One that fits as it is keeps its size: the side room is for a figure that has to be zoomed.
  const scale = Math.min(natural.width > room + SIDE_ROOM * 2 + 0.5 && room > 0 ? room / natural.width : 1, natural.height > roomTall + 1 && roomTall > 0 ? roomTall / natural.height : 1);
  // Times the zoom its page gives it (a dialog's surface), which this one replaces.
  const own = parseFloat(getComputedStyle(content).zoom) || 1;
  if (scale < 1) content.style.zoom = String(Math.max(0.5, scale) * own);
  // Half its size at the least, unless it would be cut (a stack of extra large groups on a phone).
  const cut = () => block.scrollWidth - block.clientWidth > 8;
  if (scale < 0.5 && cut()) content.style.zoom = String(Math.max(0.4, scale) * own);
  // What no zoom fits scrolls sideways in its block; the buttons' targets, 4px past its edge, are no reason to.
  block.toggleAttribute('data-playground-wide', cut());
  return content;
}

/**
 * In the page, as the block is parsed: a figure whose every component the server has drawn is fitted and shown once
 * their stylesheets have loaded. Any other figure waits for the playground's script (features.ts, withFit).
 */
export function firstFit(block: HTMLElement, fit: (block: HTMLElement) => unknown): void {
  const staged = block.classList.contains('playground--staged');
  // A closed menu has nothing to show: it does not hold back the app it opens over (device-stage.css hides its items).
  const closedMenu = (node: Element) => staged && node.localName === 'm-menu' && !node.hasAttribute('open');
  const components = [...block.querySelectorAll('*')].filter(node => node.localName.includes('-') && !/-(item|option|suggestion)$|^m-(radio|chip|tab|segment)$/.test(node.localName) && !closedMenu(node));
  if (block.dataset.playgroundRenderer || !components.length) return;
  const undrawn = components.filter(node => !node.shadowRoot);
  // A catalog figure is drawn by its script and does not size a photo already in the frame. Any other undrawn
  // component, or a figure with nothing drawn and no photo, waits for that script so it is not shown bare.
  // A photo already in the frame, with nothing undrawn except a catalog placeholder, does not need the module graph.
  // A drawn component's photos are in its shadow root (a carousel's slides): they are in the frame as well.
  const photo = !!block.querySelector('img') || components.some(node => !!node.shadowRoot?.querySelector('img'));
  // A device stage's screen shows without what its script draws over it (a snackbar, a dialog).
  const photoReady = (photo || staged) && undrawn.every(node => node.localName.startsWith('md3-catalog-'));
  if (undrawn.length && !photoReady) return;
  // A scaffold the server drew is whole: its panes are laid out by its stylesheet, and no script measures it again.
  // Its screen shows as a photo does, as soon as its sheets are in, not after the rest of a long page is parsed.
  const drawnScaffold = !undrawn.length && components.some(node => node.localName.endsWith('-scaffold'));
  const sheets = components.flatMap(node => node.shadowRoot ? [...node.shadowRoot.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')] : []);
  // A sheet that never loads must not hide the figure for ever.
  const until = performance.now() + 6000;
  const look = () => {
    if (block.dataset.playgroundFitted !== undefined || !block.isConnected) return;
    // A picker has no photo. Waiting on a frame would measure it on every frame until its script finished.
    if (!photoReady && !drawnScaffold && document.readyState === 'loading') { document.addEventListener('readystatechange', look, { once: true }); return; }
    const pageSheets = [...document.querySelectorAll<HTMLLinkElement>('head link[rel="stylesheet"]')];
    // A stage is placed by its own CSS: it is not measured, which would lay out the page while it is parsed.
    const pending = (!staged && block.clientWidth === 0)
      || sheets.some(link => link.isConnected && !link.sheet)
      || pageSheets.some(link => link.isConnected && !link.sheet);
    if (performance.now() < until && pending) { requestAnimationFrame(look); return; }
    if (!staged) fit(block);
    block.dataset.playgroundFitted = '';
  };
  look();
}
