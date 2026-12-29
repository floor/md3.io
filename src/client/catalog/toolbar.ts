// The toolbar card: <md3-catalog-toolbar>, the toolbar factory in a surface (surface.ts).
// <m-toolbar> gives each item host a tabindex for its arrow-key navigation, and a card
// is a link, which must not hold one; in the surface's shadow root they stay out of it.
// A vibrant floating toolbar of a message's actions, its overflow menu, and a paired FAB.
import 'material/elements/css/toolbar';
import 'material/elements/css/fab';
import 'material/elements/css/menu';
import createToolbar from 'material/components/toolbar';
import createFab from 'material/components/fab';
import createMenu from 'material/components/menu';
import { defineToolbar, registerStyles } from 'material/elements';
import { define as defineIconButtonCard } from './icon-button';
import { symbols } from '../../shared/icons';
import { surface } from './surface';

// The overflow menu above its button (placed in the card: its own placement reads the window's pixels).
registerStyles({ 'catalog-toolbar': '.catalog-toolbar__menu{top:auto!important;left:auto!important;bottom:var(--catalog-menu-bottom)!important;right:var(--catalog-menu-right)!important}' });
const card = (): void => surface('md3-catalog-toolbar', ['button', 'icon-button', 'toolbar', 'fab', 'menu', 'catalog-toolbar'], () => createToolbar({
  variant: 'floating',
  color: 'vibrant',
  ariaLabel: 'Message actions',
  items: [
    { icon: symbols.archive, ariaLabel: 'Archive' },
    { icon: symbols.delete, ariaLabel: 'Delete' },
    { icon: symbols.markEmailUnread, ariaLabel: 'Mark as unread' },
    { icon: symbols.snooze, ariaLabel: 'Snooze' },
  ],
  // The overflow menu opens inside the card's phone, above its button, as on a phone's screen (the owner,
  // 2026-11-28): not in the top layer, where it would spill over the page. It stays in this shadow root with its
  // styles; the card's transform keeps its fixed position within the card.
  overflow: opener => {
    // Its container is the bar: the menu leaves the page when it closes, and each opening puts it back there,
    // not in the document's body (which the second opening did, outside the card's scale and styles).
    const menu = createMenu({ opener, container: opener.parentElement, position: 'top-end', items: [{ id: 'move', text: 'Move to' }, { id: 'label', text: 'Add label' }, { id: 'mute', text: 'Mute' }] });
    opener.after(menu.element);
    // Above its button, its end edge on the button's: placed here, as the card is scaled and material's own
    // placement reads the window's pixels, not the card's.
    const place = () => {
      const parent = menu.element.offsetParent as HTMLElement | null;
      if (!parent) return;
      const box = parent.getBoundingClientRect(), button = opener.getBoundingClientRect();
      const scale = box.width / parent.offsetWidth || 1;
      menu.element.style.setProperty('--catalog-menu-bottom', `${(box.bottom - button.top) / scale + 8}px`);
      menu.element.style.setProperty('--catalog-menu-right', `${(box.right - button.right) / scale}px`);
      menu.element.classList.add('catalog-toolbar__menu');
    };
    menu.on?.('open', () => requestAnimationFrame(place));
    return menu;
  },
  fab: createFab({ icon: symbols.reply, ariaLabel: 'Reply', variant: 'tertiary-container' }),
}));

/** The button pressed in an app's toolbar, by its label. */
const pressed = (event: Event) => (event.target as Element).closest?.('m-icon-button, m-fab')?.getAttribute('aria-label');

// A message (src/server/message-screens.ts): dealt with, it gives way to the next one; Reply opens a reply under it.
const readMail = (mail: HTMLElement, signal: AbortSignal) => {
  const messages = [...mail.querySelectorAll<HTMLElement>('[data-message]')], reply = mail.querySelector<HTMLElement>('[data-reply]')!;
  // The scaffold's pane, which scrolls what it holds.
  const scroll = (end: boolean) => { const pane = mail.querySelector('[slot="main"]')?.assignedSlot?.closest('.mtrl-scaffold__pane'); pane?.scrollTo({ top: end ? pane.scrollHeight : 0, behavior: end && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' }); };
  mail.querySelector('m-toolbar')?.addEventListener('click', event => {
    const label = pressed(event);
    if (!label) return;
    if (label === 'Reply') {
      reply.hidden = false;
      scroll(true);
      reply.querySelector<HTMLElement>('m-text-field')?.focus({ preventScroll: true });
      return;
    }
    const at = messages.findIndex(message => !message.hidden);
    messages.forEach((message, index) => { message.hidden = index !== (at + 1) % messages.length; });
    reply.hidden = true;
    scroll(false);
  }, { signal });
};

// A note: the toolbar formats the selected text, or what is typed next, and shows the format at the cursor. The browser's
// own editing does the work: execCommand is marked deprecated, yet nothing has replaced it and every browser keeps it.
const FORMATS: Record<string, string> = { Bold: 'bold', Italic: 'italic', Underline: 'underline' };
const writeNote = (note: HTMLElement, signal: AbortSignal) => {
  const text = note.querySelector<HTMLElement>('[data-note]')!, toolbar = note.querySelector<HTMLElement>('m-toolbar')!;
  let range: Range | undefined;
  const colored = () => {
    const node = range?.startContainer, element = node instanceof Element ? node : node?.parentElement;
    const color = element?.closest('font[color], [style*="color"]');
    return !!color && text.contains(color);
  };
  const show = () => {
    for (const button of toolbar.querySelectorAll('m-icon-button')) {
      const label = button.getAttribute('aria-label')!, command = FORMATS[label];
      if (command || label === 'Text color') button.toggleAttribute('selected', command ? document.queryCommandState(command) : colored());
    }
  };
  document.addEventListener('selectionchange', () => {
    const selection = getSelection();
    if (!selection?.rangeCount || !text.contains(selection.anchorNode)) return;
    range = selection.getRangeAt(0).cloneRange();
    show();
  }, { signal });
  // A press on the toolbar leaves the note its selection; from the keyboard, it is put back.
  toolbar.addEventListener('pointerdown', event => event.preventDefault(), { signal });
  toolbar.addEventListener('mousedown', event => event.preventDefault(), { signal });
  toolbar.addEventListener('click', event => {
    const label = pressed(event);
    if (!label) return;
    const kept = range;
    text.focus({ preventScroll: true });
    if (kept) { const selection = getSelection()!; selection.removeAllRanges(); selection.addRange(kept); }
    if (label === 'Undo') document.execCommand('undo');
    else if (label === 'Text color') { const style = getComputedStyle(note), name = colored() ? '--mtrl-sys-color-on-surface' : '--mtrl-sys-color-primary'; document.execCommand('foreColor', false, style.getPropertyValue(name).trim()); }
    else if (FORMATS[label]) document.execCommand(FORMATS[label]);
    // After the button's own toggle.
    requestAnimationFrame(show);
  }, { signal });
};

export const define = (visual?: Element): void | (() => void) => {
  card();
  // The Overview's playgrounds: the element itself, its buttons and its FAB.
  defineIconButtonCard();
  defineToolbar();
  if (visual?.querySelector('m-fab')) void import('./fab').then(scene => scene.define());
  // A figure's scene may hold these.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  if (visual?.querySelector('m-scaffold')) void import('./scaffold').then(scene => scene.define());
  if (visual?.querySelector('m-app-bar')) void import('./app-bar').then(scene => scene.define());
  if (visual?.querySelector('m-text-field')) void import('./text-field').then(scene => scene.define());
  const mail = visual?.querySelector<HTMLElement>('.property-mail'), note = visual?.querySelector<HTMLElement>('.property-note');
  if (!mail && !note) return;
  const stop = new AbortController();
  if (mail) readMail(mail, stop.signal);
  if (note) writeNote(note, stop.signal);
  return () => stop.abort();
};
