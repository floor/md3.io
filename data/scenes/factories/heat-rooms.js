export const parts = { fields: 'm-scroll-field*', list: 'm-list', name: '[data-room]', status: '[data-status]' };

// The fields set the room chosen in the list; the unit changes what shows, the rooms keep °C.
export function heatRooms({ fields, list, name, status }) {
  const [temperature, unit] = fields, rooms = list.getAllItems();
  let room = rooms[0];
  const shown = (celsius) => Math.round(unit.getValue() === '°F' ? (celsius * 9) / 5 + 32 : celsius);
  const show = () => {
    for (const one of rooms) {
      one.trailing.content = `${shown(one.set)}°`;
      one.supportingText = one.now < one.set ? 'Heating' : 'Off';
    }
    list.refresh();
    name.textContent = room.id;
    status.textContent = `${shown(room.now)}° now, heating ${room.now < room.set ? `to ${shown(room.set)}°` : 'off'}`;
  };
  const fill = () => {
    const [from, to] = unit.getValue() === '°F' ? [41, 86] : [5, 30];
    temperature.setValues(Array.from({ length: to - from + 1 }, (_, index) => from + index));
    temperature.setValue(shown(room.set));
  };
  temperature.on('change', () => {
    const value = Number(temperature.getValue());
    if (value === shown(room.set)) return;
    room.set = unit.getValue() === '°F' ? ((value - 32) * 5) / 9 : value;
    show();
  });
  unit.on('change', () => {
    fill();
    show();
  });
  list.on('select', (event) => {
    event.preventDefault();
    room = event.item;
    list.setSelection([room.id]);
    fill();
    show();
  });
}
