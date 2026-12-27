// The row opens the dialog; its choice goes back to the row.
function openDialog(app, signal) {
  const row = app.querySelector('[data-opens-dialog]'), dialog = app.querySelector('m-dialog');
  const list = row.closest('m-list'), choices = dialog.querySelector('m-radios');
  (list ?? row).addEventListener(list ? 'activate' : 'click', (event) => {
    if (list) list.value = null;
    if (!list || event.detail.value === row.getAttribute('value')) dialog.show();
  }, { signal });
  for (const button of dialog.querySelectorAll('[slot="actions"]')) button.addEventListener('click', () => {
    const chosen = choices?.querySelector(`[value="${choices.value}"]`);
    if (button.textContent === 'OK' && chosen) row.setAttribute('supporting-text', chosen.textContent);
    dialog.close();
  }, { signal });
}
