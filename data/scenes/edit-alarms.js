// An alarm pressed, or the button for a new one, opens the time picker; the time confirmed goes to its row.
function editAlarms(app, signal) {
  const list = app.querySelector('[data-picker-alarms]'), picker = app.querySelector('m-timepicker');
  const model = app.querySelector('[data-picker-new]');
  const clock = (time) => {
    const [hours, minutes] = time.split(':').map(Number);
    return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
  };
  let alarm, added = 0;
  const open = (row) => {
    alarm = row;
    picker.value = row?.dataset.time ?? '08:00';
    picker.show();
  };
  list.addEventListener('activate', (event) => {
    list.value = null;
    open([...list.children].find((row) => row.getAttribute('value') === event.detail.value));
  }, { signal });
  app.querySelector('[data-picker-add]').addEventListener('click', () => open(), { signal });
  picker.addEventListener('confirm', () => {
    const row = alarm ?? (model.content?.firstElementChild ?? model.firstElementChild).cloneNode(true);
    row.dataset.time = picker.value;
    row.setAttribute('headline', clock(picker.value));
    if (alarm) return;
    row.setAttribute('value', `new-${++added}`);
    list.append(row);
  }, { signal });
}
