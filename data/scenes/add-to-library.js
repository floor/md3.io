// The menu's choice opens a sheet that asks for a name. Created, it takes its place in the library, from A to Z.
export function addToLibrary(app, signal) {
  const screen = app.querySelector('m-scaffold'), menu = app.querySelector('m-fab-menu'), sheet = app.querySelector('m-bottom-sheet');
  const library = app.querySelector('[data-library]'), name = sheet.querySelector('m-text-field');
  const nameOf = (card) => card.getAttribute('headline');
  let item;

  menu.addEventListener('select', (event) => {
    item = menu.querySelector(`[value="${event.detail.value}"]`);
    name.value = '';
    sheet.setAttribute('headline', item.textContent.trim());
    screen.inert = menu.inert = true;
    sheet.show();
    // The menu gives the focus back to its button as it closes.
    requestAnimationFrame(() => name.focus({ preventScroll: true }));
  }, { signal });
  const close = () => {
    screen.inert = menu.inert = false;
    sheet.close();
    menu.focus({ preventScroll: true });
  };
  const create = () => {
    const title = name.value.trim() || item.textContent.trim();
    const card = document.createElement('m-card'), cover = document.createElement('div');
    card.setAttribute('variant', 'filled');
    card.setAttribute('headline', title);
    card.setAttribute('subhead', `Your ${item.getAttribute('value')}`);
    card.setAttribute('heading-level', '2');
    cover.slot = 'media';
    cover.innerHTML = item.getAttribute('icon');
    card.append(cover);

    const cards = [...library.children], places = cards.map((other) => [other.offsetLeft, other.offsetTop]);
    library.insertBefore(card, cards.find((other) => nameOf(other).localeCompare(title) > 0) ?? null);
    close();
    requestAnimationFrame(() => {
      // Its row comes into view, above the button.
      const pane = library.closest('[slot="main"]').assignedSlot.closest('.mtrl-scaffold__pane');
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      pane.scrollTo({ top: card.offsetTop + card.offsetHeight + 96 - pane.clientHeight, behavior: still ? 'auto' : 'smooth' });
      if (still) return;
      cards.forEach((other, at) => other.animate({ transform: [`translate(${places[at][0] - other.offsetLeft}px, ${places[at][1] - other.offsetTop}px)`, 'none'] }, { duration: 400, easing: 'cubic-bezier(0.2, 0, 0, 1)' }));
      card.animate({ opacity: [0, 1], transform: ['scale(0.8)', 'none'] }, { duration: 300, delay: 200, easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)', fill: 'backwards' });
    });
  };
  sheet.querySelector('[data-cancel]').addEventListener('click', close, { signal });
  sheet.querySelector('[data-create]').addEventListener('click', create, { signal });
  name.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    // The same press would open the menu, which takes the focus.
    event.preventDefault();
    create();
  }, { signal });
  // Closed with Escape, or by a press beside it.
  sheet.addEventListener('close', () => { if (screen.inert) close(); }, { signal });
}
