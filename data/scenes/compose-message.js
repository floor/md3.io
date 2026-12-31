// Each destination has its list and its main action, which opens the sheet. Going down a list, the button keeps only its icon.
export function composeMessage(app, signal) {
  const screen = app.querySelector('m-scaffold'), bar = app.querySelector('m-navigation-bar'), button = app.querySelector('m-extended-fab'), sheet = app.querySelector('m-bottom-sheet');
  const places = [...app.querySelectorAll('[data-place]')], fields = [...sheet.querySelectorAll('m-text-field')];
  const form = sheet.querySelector('[data-state="write"]'), sent = sheet.querySelector('[data-state="sent"]');
  const pencil = button.getAttribute('icon');
  let pane, last = 0, timer = 0;

  bar.addEventListener('change', (event) => {
    const { value } = event.detail, place = places.find((part) => part.dataset.place === value);
    for (const part of places) part.hidden = part !== place;
    app.querySelector('m-app-bar').setAttribute('headline', place.dataset.title);
    button.setAttribute('icon', value === 'mail' ? pencil : bar.querySelector(`[value="${value}"]`).getAttribute('icon'));
    button.textContent = place.dataset.action;
    pane?.scrollTo(0, 0);
    button.expand();
  }, { signal });
  customElements.whenDefined('m-scaffold').then(() => {
    // The scaffold's own pane scrolls.
    screen.shadowRoot.addEventListener('scroll', (event) => {
      pane = event.target;
      const top = pane.scrollTop;
      if (top > 0 && Math.abs(top - last) < 10) return;
      if (top > last) button.collapse();
      else button.expand();
      last = top;
    }, { capture: true, passive: true, signal });
  });

  const write = (open) => {
    clearTimeout(timer);
    screen.inert = button.inert = open;
    sheet.setAttribute('headline', places.find((part) => !part.hidden).dataset.new);
    if (open) sheet.show();
    else sheet.close();
    (open ? fields[0] : button).focus({ preventScroll: true });
  };
  const show = (done) => {
    form.hidden = done;
    sent.hidden = !done;
  };
  button.addEventListener('click', () => {
    for (const field of fields) field.value = '';
    show(false);
    write(true);
  }, { signal });
  sheet.querySelector('[data-discard]').addEventListener('click', () => write(false), { signal });
  sheet.querySelector('[data-send]').addEventListener('click', () => {
    sent.querySelector('p').textContent = `Sent${fields[0].value ? ` to ${fields[0].value}` : ''}`;
    show(true);
    sent.querySelector('m-button').focus({ preventScroll: true });
    timer = setTimeout(() => write(false), 4000);
  }, { signal });
  sheet.querySelector('[data-undo]').addEventListener('click', () => {
    clearTimeout(timer);
    show(false);
    fields[0].focus({ preventScroll: true });
  }, { signal });
  // Closed with Escape, or by a press beside it.
  sheet.addEventListener('close', () => { if (screen.inert) write(false); }, { signal });
  signal?.addEventListener('abort', () => clearTimeout(timer));
}
