// The time picked and the days chosen, said in a line.
function setAlarm(app, signal) {
  const week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const picker = app.querySelector('m-timepicker'), days = app.querySelector('m-button-group');
  let time = picker.value, chosen = week.slice(0, 5);
  const clock = () => {
    const [hours, minutes] = time.split(':').map(Number);
    return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
  };
  const show = () => {
    const names = chosen.join(', ');
    const on = !names ? 'once' : chosen.length === 7 ? 'every day'
      : names === week.slice(0, 5).join(', ') ? 'on weekdays' : names === week.slice(5).join(', ') ? 'on weekends' : `on ${names}`;
    app.querySelector('[data-picker-rings]').textContent = `Rings ${on} at ${clock()}`;
  };
  for (const type of ['input', 'change']) picker.addEventListener(type, () => {
    time = picker.value;
    show();
  }, { signal });
  days.addEventListener('change', (event) => {
    chosen = week.filter((day) => event.detail.value.includes(day));
    show();
  }, { signal });
}
