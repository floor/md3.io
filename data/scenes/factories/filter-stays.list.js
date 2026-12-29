export const parts = { list: '.stays__list', left: '[data-stays-left]', count: '[data-stays-count]', boxes: '[data-stays-filters] m-checkbox*', clear: '[data-stays-clear]', done: '[data-stays-show]?', sheet: 'm-side-sheet' };

// The places that fit what is ticked: any of the types, and every extra.
export function filterStays({ list, left, count, boxes, clear, done, sheet }) {
  const kinds = ['House', 'Cabin', 'Tent', 'Historic'];
  const has = [
    ['House', 'Breakfast', 'Water view'], ['Cabin', 'Pets welcome'], ['House', 'Breakfast'], ['Cabin', 'Water view', 'Pets welcome'],
    ['Historic', 'Breakfast'], ['House', 'Water view'], ['Tent', 'Breakfast', 'Pets welcome'], ['House', 'Breakfast', 'Pets welcome'], ['Historic', 'Pets welcome'],
  ];
  // The list's own rows, and those left out at the start, by their number.
  const rows = list.getAllItems(), stays = [...rows, ...left].sort((a, b) => a.stay - b.stay);
  const show = () => {
    const ticked = boxes.filter((box) => box.isChecked()).map((box) => box.getLabel());
    const types = ticked.filter((name) => kinds.includes(name)), extras = ticked.filter((name) => !kinds.includes(name));
    const fits = stays.filter(({ stay }) => (!types.length || types.includes(has[stay][0])) && extras.every((extra) => has[stay].includes(extra)));
    rows.splice(0, rows.length, ...fits);
    list.refresh();
    count.textContent = `${fits.length} of ${stays.length} places`;
    done?.setText(`Show ${fits.length} ${fits.length === 1 ? 'place' : 'places'}`);
  };
  for (const box of boxes) box.on('change', show);
  clear.on('click', () => {
    for (const box of boxes) box.uncheck();
    show();
  });
  done?.on('click', () => sheet.close());
}
