export const parts = { screen: 'm-scaffold', bar: 'm-app-bar', destinations: 'm-navigation-bar', places: '[data-place]*', button: 'm-extended-fab', sheet: 'm-bottom-sheet', fields: 'm-bottom-sheet m-text-field*', form: '[data-state="write"]', sent: '[data-state="sent"]', said: '[data-state="sent"] p', discard: '[data-discard]', send: '[data-send]', undo: '[data-undo]' };

// Each destination has its list and its main action, which opens the sheet. Going down a list, the button keeps only its icon.
export function composeMessage({ screen, bar, destinations, places, button, sheet, fields, form, sent, said, discard, send, undo }) {
  const [to] = fields;
  let place = places[0], last = 0, timer = 0;

  destinations.on('select', ({ id }) => {
    place = places.find((part) => part.dataset.place === id);
    for (const part of places) part.hidden = part !== place;
    bar.setTitle(place.dataset.title);
    button.setIcon(id === 'mail' ? editIcon : destinations.getItems().find((item) => item.id === id).icon);
    button.setText(place.dataset.action);
    place.closest('.mtrl-scaffold__pane').scrollTo(0, 0);
    button.expand();
  });
  // The scaffold's own pane scrolls.
  screen.element.addEventListener('scroll', (event) => {
    const top = event.target.scrollTop;
    if (top > 0 && Math.abs(top - last) < 10) return;
    if (top > last) button.collapse();
    else button.expand();
    last = top;
  }, { capture: true, passive: true });

  // The page and its button wait while the sheet is open.
  const wait = (waiting) => { screen.element.inert = button.element.inert = waiting; };
  const write = (open) => {
    clearTimeout(timer);
    wait(open);
    sheet.setTitle(place.dataset.new);
    if (open) sheet.open();
    else sheet.close();
    (open ? to.input : button.element).focus({ preventScroll: true });
  };
  const show = (done) => {
    form.hidden = done;
    sent.hidden = !done;
  };
  button.on('click', () => {
    for (const field of fields) field.setValue('');
    show(false);
    write(true);
  });
  discard.on('click', () => write(false));
  send.on('click', () => {
    said.textContent = `Sent${to.getValue() ? ` to ${to.getValue()}` : ''}`;
    show(true);
    undo.element.focus({ preventScroll: true });
    timer = setTimeout(() => write(false), 4000);
  });
  undo.on('click', () => {
    clearTimeout(timer);
    show(false);
    to.input.focus({ preventScroll: true });
  });
  // Closed with Escape, or by a press beside it.
  sheet.on('close', () => { if (screen.element.inert) write(false); });
}
