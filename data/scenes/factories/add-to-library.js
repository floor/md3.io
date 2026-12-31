export const parts = { scaffold: 'm-scaffold', menu: 'm-fab-menu', kinds: 'm-fab-menu@items', sheet: 'm-bottom-sheet', name: 'm-text-field', cancel: '[data-cancel]', save: '[data-create]', library: '[data-library]' };

// The menu's choice opens a sheet that asks for a name. Created, it takes its place in the library, from A to Z.
export function addToLibrary({ scaffold, menu, kinds, sheet, name, cancel, save, library }) {
  const titleOf = (card) => card.querySelector('.mtrl-card__header-title').textContent;
  // The page and its button wait while the sheet is open.
  const wait = (waiting) => { scaffold.element.inert = menu.element.inert = waiting; };
  let kind;

  const close = () => {
    wait(false);
    sheet.close();
    menu.fab.focus({ preventScroll: true });
  };
  const add = () => {
    const title = name.getValue().trim() || kind.text, cover = document.createElement('div');
    cover.className = 'media';
    cover.innerHTML = kind.icon;
    const card = createCard({
      variant: 'filled',
      header: { title, subtitle: `Your ${kind.id}`, headingLevel: 2 },
      media: { element: cover },
    }).element;
    const cards = [...library.children], places = cards.map((other) => [other.offsetLeft, other.offsetTop]);
    library.insertBefore(card, cards.find((other) => titleOf(other).localeCompare(title) > 0) ?? null);
    close();
    requestAnimationFrame(() => appear(card, cards, places));
  };
  const appear = (card, cards, places) => {
    // Its row comes into view, above the button.
    const pane = library.closest('.mtrl-scaffold__pane'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    pane.scrollTo({ top: card.offsetTop + card.offsetHeight + 96 - pane.clientHeight, behavior: still ? 'auto' : 'smooth' });
    if (still) return;
    cards.forEach((other, at) => {
      const from = `translate(${places[at][0] - other.offsetLeft}px, ${places[at][1] - other.offsetTop}px)`;
      other.animate({ transform: [from, 'none'] }, { duration: 400, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
    });
    card.animate({ opacity: [0, 1], transform: ['scale(0.8)', 'none'] }, { duration: 300, delay: 200, easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)', fill: 'backwards' });
  };

  menu.on('select', ({ id }) => {
    kind = kinds.find((one) => one.id === id);
    name.setValue('');
    sheet.setTitle(kind.text);
    wait(true);
    sheet.open();
    // The menu gives the focus back to its button as it closes.
    requestAnimationFrame(() => name.input.focus({ preventScroll: true }));
  });
  cancel.on('click', close);
  save.on('click', add);
  name.input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    // The same press would open the menu, which takes the focus.
    event.preventDefault();
    add();
  });
  // Closed with Escape, or by a press beside it.
  sheet.on('close', () => { if (scaffold.element.inert) close(); });
}
