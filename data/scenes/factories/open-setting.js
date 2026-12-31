export const parts = { screen: 'm-scaffold', lists: '[slot="main"] m-list*', switches: 'm-list[aria-label="Connections"] m-switch*', opened: '[data-settings-open]', bar: '[data-settings-open] m-app-bar', rows: '[data-settings-rows]', back: '[data-settings-back]', pages: '[data-settings-page]*' };

// A row pressed opens its page over the settings, which keeps what is switched there. Airplane mode turns the other
// connections off, and back on after it.
export function openSetting({ screen, lists, switches, opened, bar, rows, back, pages }) {
  let opener;
  const show = (shown) => {
    opened.hidden = !shown;
    screen.element.inert = shown;
    (shown ? back.element : opener).focus();
  };
  // A page is named as the row that opens it.
  const pageOf = (name) => pages.flat().find((page) => page.querySelector(`[aria-label="${name}"]`));
  for (const list of lists) {
    list.on('select', (event) => {
      event.preventDefault();
      const page = pageOf(event.item.id);
      if (!page) return;
      opener = event.action;
      bar.setTitle(event.item.id);
      rows.replaceChildren(page);
      show(true);
    });
  }
  back.on('click', () => show(false));

  const [wifi, bluetooth, airplane] = switches, others = [wifi, bluetooth];
  let before = [];
  airplane.on('change', () => {
    if (airplane.isChecked()) before = others.filter((other) => other.isChecked());
    for (const other of others) {
      if (!airplane.isChecked() && before.includes(other)) other.check();
      else other.uncheck();
    }
  });
}
