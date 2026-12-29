export const parts = { rows: '[data-price]*', boxes: '[data-child]*', all: '[data-parent]?', order: '[data-order]', said: '[data-said]' };

// The button says what the bowl costs with what is chosen, and adds it to the order.
export function addUp({ rows, boxes, all, order, said }) {
  const chosen = () => boxes.filter((box) => box.isChecked());
  const show = () => {
    const total = chosen().reduce((sum, box) => sum + Number(rows[boxes.indexOf(box)].dataset.price), 6);
    order.setText(`Add to order · €${total.toFixed(2)}`);
    said.textContent = '';
  };
  for (const box of [...boxes, all]) box?.on('change', show);
  order.on('click', () => {
    const names = chosen().map((box) => box.getLabel().toLowerCase());
    said.textContent = `Added: breakfast bowl${names.length ? ` with ${names.join(', ')}` : ''}`;
  });
}
