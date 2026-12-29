// Dates opens the picker; the dates chosen change the stay, its nights and its price.
function chooseDates(app, signal) {
  const dates = app.querySelector('[data-picker-dates]'), nights = app.querySelector('[data-picker-nights]');
  const total = app.querySelector('[data-picker-total]'), picker = app.querySelector('m-datepicker');
  const price = Number(app.dataset.night), cleaning = Number(app.dataset.fee);
  const day = (date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const list = dates.closest('m-list');
  list.addEventListener('activate', () => {
    list.value = null;
    picker.show();
  }, { signal });
  picker.addEventListener('change', () => {
    const [start, end] = String(picker.value).split('/').map((date) => new Date(`${date}T00:00`));
    if (!end) return;
    const count = Math.round((end - start) / 86400000), said = `${count} ${count === 1 ? 'night' : 'nights'}`;
    dates.setAttribute('supporting-text', `${day(start)} – ${day(end)}, ${said}`);
    nights.setAttribute('headline', `€${price} × ${said}`);
    nights.setAttribute('trailing-text', `€${price * count}`);
    total.setAttribute('trailing-text', `€${price * count + cleaning}`);
  }, { signal });
}
