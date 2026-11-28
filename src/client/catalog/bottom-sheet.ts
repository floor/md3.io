// The bottom-sheet card: <m-bottom-sheet>.
import 'material/elements/css/bottom-sheet';
import { defineBottomSheet } from 'material/elements';
import { define as defineButtonCard } from './button';

// Without its handle, material gives the sheet no room at its top: the headline or the content touches the edge
// (listed in the page's known issues). The figures give it 24px there, added to the sheet's own styles.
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
  defineBottomSheet();
  void customElements.whenDefined('m-bottom-sheet').then(() => requestAnimationFrame(() => {
    for (const sheet of document.querySelectorAll('m-bottom-sheet[no-drag-handle]')) giveRoom(sheet);
  }));
};
