export const parts = { stays: '[data-stay]*', grid: '.stays__grid', count: '[data-stays-count]', boxes: '[data-stays-filters] m-checkbox*', clear: '[data-stays-clear]', done: '[data-stays-show]?', sheet: 'm-side-sheet' };

// The places that fit what is ticked: any of the types, and every extra.
export function filterStays({ stays, count, boxes, clear, done, sheet }) {
  const kinds = ['House', 'Cabin', 'Tent', 'Historic'];
  const has = [
    ['House', 'Breakfast', 'Water view'], ['Cabin', 'Pets welcome'], ['House', 'Breakfast'], ['Cabin', 'Water view', 'Pets welcome'],
    ['Historic', 'Breakfast'], ['House', 'Water view'], ['Tent', 'Breakfast', 'Pets welcome'], ['House', 'Breakfast', 'Pets welcome'], ['Historic', 'Pets welcome'],
  ];
  const show = () => {
    const ticked = boxes.filter((box) => box.isChecked()).map((box) => box.getLabel());
    const types = ticked.filter((name) => kinds.includes(name)), extras = ticked.filter((name) => !kinds.includes(name));
    const fits = has.map((what) => (!types.length || types.includes(what[0])) && extras.every((extra) => what.includes(extra)));
    stays.forEach((stay, index) => { stay.element.hidden = !fits[index]; });
    const found = fits.filter(Boolean).length;
    count.textContent = `${found} of ${stays.length} places`;
    done?.setText(`Show ${found} ${found === 1 ? 'place' : 'places'}`);
  };
  for (const box of boxes) box.on('change', show);
  clear.on('click', () => {
    for (const box of boxes) box.uncheck();
    show();
  });
  done?.on('click', () => sheet.close());
}
