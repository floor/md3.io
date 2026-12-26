// The view fills a phone's window, and is docked under the bar in a wider one.
function fitSearch(app) {
  const phone = matchMedia('(max-width: 599px)');
  const fit = () => app.querySelector('m-search').setAttribute('view-mode', phone.matches ? 'fullscreen' : 'docked');
  phone.addEventListener('change', fit);
  fit();
  return () => phone.removeEventListener('change', fit);
}
