// Birthday opens the picker, where the date is typed; its row shows the date kept.
function chooseBirthday(app) {
  const birthday = app.querySelector('[data-picker-birthday]'), picker = app.querySelector('m-datepicker');
  const list = birthday.closest('m-list');
  list.addEventListener('activate', () => {
    list.value = null;
    picker.show();
  });
  picker.addEventListener('change', () => {
    const date = new Date(`${picker.value}T00:00`);
    birthday.setAttribute('supporting-text', date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }));
  });
}
