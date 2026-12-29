export const parts = { picker: 'm-timepicker', days: 'm-button-group', rings: '[data-picker-rings]' };

// The time picked and the days chosen, said in a line.
export function setAlarm({ picker, days, rings }) {
  const week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  let chosen = week.slice(0, 5);
  const show = () => {
    const [hours, minutes] = picker.getValue().split(':');
    const names = chosen.join(', ');
    const on = !names ? 'once' : chosen.length === 7 ? 'every day'
      : names === week.slice(0, 5).join(', ') ? 'on weekdays' : names === week.slice(5).join(', ') ? 'on weekends' : `on ${names}`;
    rings.textContent = `Rings ${on} at ${hours % 12 || 12}:${minutes} ${hours < 12 ? 'AM' : 'PM'}`;
  };
  for (const event of ['input', 'change']) picker.on(event, show);
  days.on('change', ({ value }) => {
    chosen = week.filter((day) => value.includes(day));
    show();
  });
}
