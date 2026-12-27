// The first box follows the others (all, some or none), and sets them all.
function checkAll(app, signal) {
  const all = app.querySelector('[data-parent]'), boxes = [...app.querySelectorAll('[data-child]')];
  const show = () => {
    const checked = boxes.filter((box) => box.checked).length;
    all.checked = checked === boxes.length;
    all.indeterminate = checked > 0 && checked < boxes.length;
  };
  for (const box of boxes) box.addEventListener('change', show, { signal });
  all.addEventListener('change', () => {
    for (const box of boxes) box.checked = all.checked;
  }, { signal });
}
