// Each density shows less of a message; the times come and go.
function settleMail(app, signal) {
  const settings = app.querySelector('[data-mail-settings]'), list = app.querySelector('.mail__list');
  const density = settings.querySelector('m-radios'), times = settings.querySelector('m-checkbox');
  const names = ['leading-avatar', 'supporting-text', 'trailing-text'];
  const mails = [...list.children].map((row) => ({ row, has: names.map((name) => row.getAttribute(name)) }));
  settings.addEventListener('change', () => {
    const shown = [density.value === 'default', density.value !== 'compact', times.checked];
    for (const { row, has } of mails) names.forEach((name, index) => {
      if (shown[index]) row.setAttribute(name, has[index]);
      else row.removeAttribute(name);
    });
  }, { signal });
}
