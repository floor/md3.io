export const parts = { scaffold: 'm-scaffold', button: 'm-fab', sheet: 'm-bottom-sheet', title: 'm-text-field[label="Title"]', text: 'm-text-field[label="Note"]', cancel: '[data-cancel]', save: '[data-save]', newest: '[data-newest]' };

// The button opens a sheet for a new note, and a note pressed opens in it too. Saved, a new one comes first under the pinned ones.
export function writeNote({ scaffold, button, sheet, title, text, cancel, save, newest }) {
  const titleOf = (card) => card.querySelector('.mtrl-card__header-title');
  // The page and its button wait while the sheet is open.
  const wait = (waiting) => { scaffold.element.inert = button.element.inert = waiting; };
  let note;

  const open = (card) => {
    note = card;
    title.setValue(card ? titleOf(card).textContent : '');
    text.setValue(card ? card.querySelector('p').textContent : '');
    sheet.setTitle(card ? 'Edit note' : 'New note');
    wait(true);
    sheet.open();
    title.input.focus({ preventScroll: true });
  };
  const close = () => {
    wait(false);
    sheet.close();
    (note ?? button.element).focus({ preventScroll: true });
  };
  const add = (headline, body) => {
    const below = [...newest.children], tops = below.map((other) => other.offsetTop);
    const card = createCard({ variant: 'outlined', clickable: true, header: { title: headline, headingLevel: 3 }, content: { text: body } }).element;
    newest.prepend(card);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // The notes under it move down to make its place, then it appears.
    requestAnimationFrame(() => {
      below.forEach((other, at) => other.animate({ transform: [`translateY(${tops[at] - other.offsetTop}px)`, 'none'] }, { duration: 400, easing: 'cubic-bezier(0.2, 0, 0, 1)' }));
      card.animate({ opacity: [0, 1], transform: ['scale(0.9)', 'none'] }, { duration: 300, delay: 150, easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)', fill: 'backwards' });
    });
  };

  button.on('click', () => open());
  // A note is a card that can be pressed, with the keyboard too.
  scaffold.element.addEventListener('click', (event) => {
    const card = event.target.closest('.mtrl-card[role="button"]');
    if (card) open(card);
  });
  cancel.on('click', close);
  save.on('click', () => {
    const headline = title.getValue().trim() || 'Untitled', body = text.getValue().trim();
    if (note) {
      titleOf(note).textContent = headline;
      note.querySelector('p').textContent = body;
    } else if (body || title.getValue().trim()) add(headline, body);
    close();
  });
  // Closed with Escape, or by a press beside it.
  sheet.on('close', () => { if (scaffold.element.inert) close(); });
}
