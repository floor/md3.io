export const parts = { boxes: 'm-checkbox*', count: '[data-counted]' };

// How many are ticked, said under them.
export function countChecked({ boxes, count }) {
  const show = () => { count.textContent = `${boxes.filter((box) => box.isChecked()).length} of ${boxes.length} packed`; };
  for (const box of boxes) box.on('change', show);
}
