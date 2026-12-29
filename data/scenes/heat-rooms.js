// The fields set the room chosen in the list; the unit changes what shows, the rooms keep °C.
function heatRooms(app, signal) {
  const [temperature, unit] = app.querySelectorAll('m-scroll-field');
  const list = app.querySelector('m-list'), rooms = [...list.children];
  let room = rooms[0];
  const shown = (celsius) => Math.round(unit.value === '°F' ? (celsius * 9) / 5 + 32 : Number(celsius));
  const show = () => {
    for (const { dataset, ...row } of rooms.map((item) => ({ item, dataset: item.dataset }))) {
      const heats = Number(dataset.now) < Number(dataset.set);
      row.item.setAttribute('trailing-text', `${shown(dataset.set)}°`);
      row.item.setAttribute('supporting-text', heats ? 'Heating' : 'Off');
    }
    const { now, set } = room.dataset;
    app.querySelector('[data-room]').textContent = room.getAttribute('value');
    app.querySelector('[data-status]').textContent = `${shown(now)}° now, heating ${Number(now) < Number(set) ? `to ${shown(set)}°` : 'off'}`;
  };
  const fill = () => {
    const [from, to] = unit.value === '°F' ? [41, 86] : [5, 30];
    temperature.setValues(Array.from({ length: to - from + 1 }, (_, index) => from + index));
    temperature.setValue(shown(room.dataset.set));
  };
  temperature.addEventListener('change', () => {
    const value = Number(temperature.value);
    if (value === shown(room.dataset.set)) return;
    room.dataset.set = unit.value === '°F' ? ((value - 32) * 5) / 9 : value;
    show();
  }, { signal });
  unit.addEventListener('change', () => {
    fill();
    show();
  }, { signal });
  list.addEventListener('activate', (event) => {
    // The room pressed again stays the one chosen.
    list.value = event.detail.value;
    room = rooms.find((row) => row.getAttribute('value') === event.detail.value);
    fill();
    show();
  }, { signal });
}
