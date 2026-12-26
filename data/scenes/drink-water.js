// Add puts the amount in the day's list; the line and the bar follow, in ml or in ounces.
function drinkWater(app) {
  const [amount, unit] = app.querySelectorAll('m-scroll-field');
  const list = app.querySelector('m-list'), progress = app.querySelector('m-progress');
  const goal = Number(progress.max ?? progress.getAttribute('max')), ounce = 29.5735;
  let ounces = false, added = 0;
  const text = (ml) => Math.round(ounces ? ml / ounce : ml);
  const show = () => {
    const rows = [...list.children], name = ounces ? 'oz' : 'ml';
    const total = rows.reduce((sum, row) => sum + Number(row.dataset.ml), 0);
    for (const row of rows) row.setAttribute('trailing-text', `${text(row.dataset.ml)} ${name}`);
    app.querySelector('[data-total]').textContent = total < goal ? `${text(total)} of ${text(goal)} ${name}` : `${text(total)} ${name}, today's goal reached`;
    progress.value = Math.min(total, goal);
  };
  unit.addEventListener('change', () => {
    if (ounces === (unit.value === 'oz')) return;
    const value = Number(amount.value);
    ounces = !ounces;
    amount.setValues(Array.from({ length: ounces ? 33 : 20 }, (_, index) => (ounces ? index + 2 : (index + 1) * 50)));
    amount.setValue(ounces ? Math.max(2, Math.round(value / ounce)) : Math.max(50, Math.round((value * ounce) / 50) * 50));
    show();
  });
  app.querySelector('[data-add]').addEventListener('click', () => {
    const row = document.createElement('m-list-item');
    row.setAttribute('value', `added-${++added}`);
    row.setAttribute('headline', 'Water');
    row.setAttribute('supporting-text', new Date().toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' }));
    row.dataset.ml = Number(amount.value) * (ounces ? ounce : 1);
    list.prepend(row);
    show();
  });
}
