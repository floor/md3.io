export const parts = { bar: 'm-app-bar', clear: '[data-clear]', ask: '[data-asks]', picks: '[data-pick]*', boxes: '[data-pick] m-checkbox*', dialog: 'm-dialog', none: '[data-none]' };

// The photos picked are counted in the bar; the dialog asks, and only its Delete takes them away.
export function deleteForGood({ bar, clear, ask, picks, boxes, dialog, none }) {
  const picked = () => picks.filter((pick, at) => pick.isConnected && boxes[at].isChecked());
  const show = () => {
    const chosen = picked(), count = chosen.length;
    for (const pick of picks) pick.classList.toggle('is-picked', chosen.includes(pick));
    bar.setTitle(count ? `${count} selected` : 'Photos');
    clear.element.hidden = ask.element.hidden = !count;
    none.hidden = picks.some((pick) => pick.isConnected);
  };
  picks.forEach((pick, at) => {
    boxes[at].on('change', show);
    // The photo picks as its box does.
    pick.addEventListener('click', (event) => {
      if (boxes[at].element.contains(event.target)) return;
      boxes[at].toggle();
      show();
    });
  });
  clear.on('click', () => {
    for (const box of boxes) box.uncheck();
    show();
  });
  ask.on('click', () => {
    const count = picked().length;
    dialog.setTitle(`Delete ${count} photo${count === 1 ? '' : 's'} for good?`);
    dialog.open();
  });
  dialog.getFooterElement().lastElementChild.addEventListener('click', () => {
    for (const pick of picked()) pick.remove();
    show();
  });
}
