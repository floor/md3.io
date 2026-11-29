// The bottom-sheet card: <m-bottom-sheet>.
import 'material/elements/css/bottom-sheet';
import 'material/elements/css/list';
import 'material/elements/css/card';
import 'material/elements/css/divider';
import { defineBottomSheet, defineCard, defineDivider, defineList } from 'material/elements';
import { define as defineButtonCard } from './button';

// Without its handle, material gives the sheet no room at its top: the headline or the content touches the edge
// (listed in the page's known issues; FLO-1745 in material). The figures give it 24px there, added to the sheet's own
// styles; this goes once material gives the room itself.
const ROOM = '.mtrl-bottom-sheet__container:not(:has(.mtrl-bottom-sheet__handle)){padding-top:24px}';
let room: CSSStyleSheet | undefined;
const giveRoom = (sheet: Element): void => {
  const root = sheet.shadowRoot;
  if (!root || !('adoptedStyleSheets' in root)) return;
  room ??= (() => { const style = new CSSStyleSheet(); style.replaceSync(ROOM); return style; })();
  if (!root.adoptedStyleSheets.includes(room)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, room];
};

export const define = (): void => {
  defineButtonCard();
  // The sheets' content: lists, clickable cards and dividers (component-properties.ts).
  defineList();
  defineCard();
  defineDivider();
  defineBottomSheet();
  void customElements.whenDefined('m-bottom-sheet').then(() => requestAnimationFrame(() => {
    for (const sheet of document.querySelectorAll('m-bottom-sheet[no-drag-handle]')) giveRoom(sheet);
  }));
};
