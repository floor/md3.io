// Each press adds one to the list, and the line above counts them.
function addItems(app, signal) {
  const list = app.querySelector('[data-fab-items]'), count = app.querySelector('[data-fab-count]');
  const model = app.querySelector('[data-fab-additions]');
  const additions = [...(model.content?.children.length ? model.content : model).children];
  const time = (row) => (row.getAttribute('trailing-text') ?? '').padStart(5, '0');
  let added = 0;
  const add = (addition) => {
    const row = addition.cloneNode(true);
    row.setAttribute('value', `new-${++added}`);
    // In its place by the hour, or first.
    const sorted = list.hasAttribute('data-fab-sorted');
    list.insertBefore(row, sorted ? [...list.children].find((other) => time(other) > time(row)) ?? null : list.firstElementChild);
    const total = list.children.length;
    count.textContent = `${total} ${total === 1 ? count.dataset.one : count.dataset.many}`;
  };
  const menu = app.querySelector('m-fab-menu');
  menu?.addEventListener('select', (event) => add(additions.find((row) => row.dataset.for === event.detail.value)), { signal });
  app.querySelector('m-fab, m-extended-fab')?.addEventListener('click', () => add(additions[added % additions.length]), { signal });
}
