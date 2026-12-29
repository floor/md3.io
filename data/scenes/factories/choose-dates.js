export const parts = { app: 'app', lists: 'm-list*', picker: 'm-datepicker' };

// Dates opens the picker; the dates chosen change the stay, its nights and its price.
export function chooseDates({ app, lists, picker }) {
  const [stay, prices] = lists;
  const dates = stay.getAllItems().find((item) => item.pickerDates);
  const nights = prices.getAllItems().find((item) => item.pickerNights), total = prices.getAllItems().find((item) => item.pickerTotal);
  const price = Number(app.dataset.night), cleaning = Number(app.dataset.fee);
  const day = (date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  stay.on('select', (event) => {
    event.preventDefault();
    if (event.item === dates) picker.open();
  });
  picker.on('change', ({ value }) => {
    const [start, end] = value ?? [];
    if (!end) return;
    const count = Math.round((end - start) / 86400000), said = `${count} ${count === 1 ? 'night' : 'nights'}`;
    dates.supportingText = `${day(start)} – ${day(end)}, ${said}`;
    nights.headline = `€${price} × ${said}`;
    nights.trailing.content = `€${price * count}`;
    total.trailing.content = `€${price * count + cleaning}`;
    stay.refresh();
    prices.refresh();
  });
}
