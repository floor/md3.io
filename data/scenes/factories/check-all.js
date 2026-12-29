export const parts = { all: '[data-parent]', boxes: '[data-child]*' };

// The first box follows the others (all, some or none), and sets them all.
export function checkAll({ all, boxes }) {
  const show = () => {
    const checked = boxes.filter((box) => box.isChecked()).length;
    if (checked === boxes.length) all.check();
    else all.uncheck();
    all.setIndeterminate(checked > 0 && checked < boxes.length);
  };
  for (const box of boxes) box.on('change', show);
  all.on('change', () => {
    for (const box of boxes) all.isChecked() ? box.check() : box.uncheck();
  });
}
