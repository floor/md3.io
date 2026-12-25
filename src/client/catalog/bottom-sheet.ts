// The bottom-sheet card: <m-bottom-sheet>.
import 'material/elements/css/bottom-sheet';
import 'material/elements/css/list';
import 'material/elements/css/card';
import 'material/elements/css/divider';
import 'material/elements/css/progress';
import { defineBottomSheet, defineCard, defineDivider, defineList, defineProgress } from 'material/elements';
import { define as defineButtonCard } from './button';
import { define as defineChipsCard } from './chips';
import { define as defineIconButtonCard } from './icon-button';

// Material gives the sheet 56px at each side in a window wider than 640px, as M3 does. It asks the browser's window; in a
// device stage the window is the device's, so a phone's sheet spans its screen (component-pages.css names the container).
const IN_STAGE = '@container stage-window (max-width: 640px){.mtrl-bottom-sheet__container{margin-inline:0}}';
let inStage: CSSStyleSheet | undefined;
const fitStage = (sheet: Element): void => {
  const root = sheet.shadowRoot;
  if (!root || !('adoptedStyleSheets' in root)) return;
  inStage ??= (() => { const style = new CSSStyleSheet(); style.replaceSync(IN_STAGE); return style; })();
  if (!root.adoptedStyleSheets.includes(inStage)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, inStage];
};

// A sheet's action closes it, as an app does, and leaves no row chosen for the next time. People ticked are counted on
// the button that sends to them.
const runActions = (visual: Element): (() => void) => {
  const close = (inside: Element) => inside.closest('m-bottom-sheet')?.removeAttribute('open');
  const onActivate = (event: Event) => {
    const list = event.target as HTMLElement & { value?: string | null };
    if (!list.matches('[data-sheet-actions]')) return;
    list.value = null;
    close(list);
  };
  const onClick = (event: Event) => { const button = (event.target as Element).closest('[data-sheet-close]'); if (button) close(button); };
  const onChange = (event: Event) => {
    const people = (event.target as Element).closest<HTMLElement & { value?: string[] }>('[data-sheet-people]');
    const send = people?.parentElement?.querySelector<HTMLElement>('[data-sheet-send]');
    if (!people || !send) return;
    const count = people.value?.length ?? 0;
    send.textContent = count ? `Send to ${count}` : 'Send';
    send.toggleAttribute('disabled', !count);
  };
  visual.addEventListener('activate', onActivate);
  visual.addEventListener('click', onClick);
  visual.addEventListener('change', onChange);
  return () => { visual.removeEventListener('activate', onActivate); visual.removeEventListener('click', onClick); visual.removeEventListener('change', onChange); };
};

export const define = (visual?: Element): void | (() => void) => {
  defineButtonCard();
  // The sheets' content: lists, clickable cards and dividers (component-properties.ts); their apps: chips and icon
  // buttons (sheet-screens.ts).
  defineList();
  defineCard();
  defineDivider();
  defineChipsCard();
  defineIconButtonCard();
  defineProgress();
  defineBottomSheet();
  void customElements.whenDefined('m-bottom-sheet').then(() => {
    for (const sheet of document.querySelectorAll('.property-app--sheet m-bottom-sheet')) fitStage(sheet);
  });
  // The restaurant's photos.
  if (visual?.querySelector('m-carousel')) void import('./carousel').then(scene => scene.define());
  return visual ? runActions(visual) : undefined;
};
