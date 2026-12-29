// The photos picked are counted in the bar; the dialog asks, and only its Delete takes them away.
function deleteForGood(app, signal) {
  const bar = app.querySelector('m-app-bar'), grid = app.querySelector('[data-picks]'), dialog = app.querySelector('m-dialog');
  const picks = () => [...grid.querySelectorAll('[data-pick]')], boxOf = (pick) => pick.querySelector('m-checkbox');
  const picked = () => picks().filter((pick) => boxOf(pick).checked);
  const show = () => {
    const count = picked().length;
    for (const pick of picks()) pick.classList.toggle('is-picked', boxOf(pick).checked);
    bar.setAttribute('headline', count ? `${count} selected` : 'Photos');
    for (const button of bar.querySelectorAll('m-icon-button')) button.hidden = !count;
    app.querySelector('[data-none]').hidden = picks().length > 0;
  };
  grid.addEventListener('change', show, { signal });
  // The photo picks as its box does.
  grid.addEventListener('click', (event) => {
    const pick = event.target.closest('[data-pick]');
    if (!pick || event.target.closest('m-checkbox')) return;
    boxOf(pick).checked = !boxOf(pick).checked;
    show();
  }, { signal });
  bar.querySelector('[data-clear]').addEventListener('click', () => {
    for (const pick of picked()) boxOf(pick).checked = false;
    show();
  }, { signal });
  bar.querySelector('[data-asks]').addEventListener('click', () => {
    const count = picked().length;
    dialog.setAttribute('headline', `Delete ${count} photo${count === 1 ? '' : 's'} for good?`);
    dialog.show();
  }, { signal });
  for (const button of dialog.querySelectorAll('[slot="actions"]')) button.addEventListener('click', () => {
    if (button.textContent === 'Delete') for (const pick of picked()) pick.remove();
    show();
    dialog.close();
  }, { signal });
}
