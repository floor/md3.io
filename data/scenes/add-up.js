// The button says what the bowl costs with what is chosen, and adds it to the order.
export function addUp(app, signal) {
  const order = app.querySelector('[data-order]'), said = app.querySelector('[data-said]');
  const chosen = () => [...app.querySelectorAll('[data-price]')].filter((row) => row.querySelector('m-checkbox').checked);
  app.addEventListener('change', () => {
    const total = chosen().reduce((sum, row) => sum + Number(row.dataset.price), 6);
    order.textContent = `Add to order · €${total.toFixed(2)}`;
    said.textContent = '';
  }, { signal });
  order.addEventListener('click', () => {
    const names = chosen().map((row) => row.querySelector('m-checkbox').textContent.trim().toLowerCase());
    said.textContent = `Added: breakfast bowl${names.length ? ` with ${names.join(', ')}` : ''}`;
  }, { signal });
}
