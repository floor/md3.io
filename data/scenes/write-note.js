// The button opens a sheet for a new note, and a note pressed opens in it too. Saved, a new one comes first under the pinned ones.
export function writeNote(app, signal) {
  const screen = app.querySelector('m-scaffold'), button = app.querySelector('m-fab'), sheet = app.querySelector('m-bottom-sheet');
  const [title, text] = sheet.querySelectorAll('m-text-field'), column = app.querySelector('[data-newest]');
  let note;

  const open = (card) => {
    note = card;
    title.value = card?.getAttribute('headline') ?? '';
    text.value = card?.querySelector('p').textContent ?? '';
    sheet.setAttribute('headline', card ? 'Edit note' : 'New note');
    screen.inert = button.inert = true;
    sheet.show();
    title.focus({ preventScroll: true });
  };
  const close = () => {
    screen.inert = button.inert = false;
    sheet.close();
    (note ?? button).focus({ preventScroll: true });
  };
  const add = () => {
    const card = document.createElement('m-card'), below = [...column.children], tops = below.map((other) => other.offsetTop);
    card.setAttribute('variant', 'outlined');
    card.setAttribute('clickable', '');
    card.setAttribute('heading-level', '3');
    card.append(document.createElement('p'));
    column.prepend(card);
    return () => {
      // The notes under it move down to make its place, then it appears.
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      below.forEach((other, at) => other.animate({ transform: [`translateY(${tops[at] - other.offsetTop}px)`, 'none'] }, { duration: 400, easing: 'cubic-bezier(0.2, 0, 0, 1)' }));
      card.animate({ opacity: [0, 1], transform: ['scale(0.9)', 'none'] }, { duration: 300, delay: 150, easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)', fill: 'backwards' });
    };
  };

  button.addEventListener('click', () => open(), { signal });
  screen.addEventListener('click', (event) => {
    const card = event.target.closest('m-card[clickable]');
    if (card) open(card);
  }, { signal });
  sheet.querySelector('[data-cancel]').addEventListener('click', close, { signal });
  sheet.querySelector('[data-save]').addEventListener('click', () => {
    const headline = title.value.trim(), body = text.value.trim();
    if (headline || body) {
      const appear = note ? undefined : add(), card = note ?? column.firstElementChild;
      card.setAttribute('headline', headline || 'Untitled');
      card.querySelector('p').textContent = body;
      if (appear) requestAnimationFrame(appear);
    }
    close();
  }, { signal });
  // Closed with Escape, or by a press beside it.
  sheet.addEventListener('close', () => { if (screen.inert) close(); }, { signal });
}
