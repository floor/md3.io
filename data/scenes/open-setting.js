// A row pressed opens its page over the settings, which keeps what is switched there. Airplane mode turns the other
// connections off, and back on after it.
function openSetting(app, signal) {
  const screen = app.querySelector('m-scaffold'), opened = app.querySelector('[data-settings-open]');
  const models = [...app.querySelectorAll('template[data-settings-page]')], pages = new Map();
  let opener;
  const connections = screen.querySelector('m-list[aria-label="Connections"]');
  const show = (shown) => {
    opened.hidden = !shown;
    screen.inert = shown;
    (shown ? opened.querySelector('[data-settings-back]') : opener).focus();
  };
  app.addEventListener('activate', (event) => {
    const { value } = event.detail, model = models.find((one) => one.dataset.settingsPage === value);
    if (!model) return;
    // The list keeps its rows' buttons in its own root.
    opener = event.target.shadowRoot?.activeElement ?? event.target;
    event.target.value = null;
    const page = pages.get(value) ?? (model.content?.firstElementChild ?? model.firstElementChild).cloneNode(true);
    pages.set(value, page);
    opened.querySelector('m-app-bar').setAttribute('headline', value);
    opened.querySelector('[data-settings-rows]').replaceChildren(page);
    show(true);
  }, { signal });
  opened.querySelector('[data-settings-back]').addEventListener('click', () => show(false), { signal });
  let before = [];
  connections.addEventListener('change', (event) => {
    // The list keeps its rows' switches in its own root: the one changed is on the event's path.
    const changed = event.composedPath().find((node) => node.localName === 'm-switch');
    if (changed?.getAttribute('aria-label') !== 'Airplane mode') return;
    const others = ['Wi-Fi', 'Bluetooth'].map((name) => (connections.shadowRoot ?? connections).querySelector(`m-switch[aria-label="${name}"]`));
    if (changed.checked) before = others.map((other) => other.checked);
    others.forEach((other, index) => { other.checked = !changed.checked && Boolean(before[index]); });
  }, { signal });
}
