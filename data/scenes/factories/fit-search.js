export const parts = { search: 'm-search' };

// The view fills a phone's window, and is docked under the bar in a wider one.
export function fitSearch({ search }) {
  const phone = matchMedia('(max-width: 599px)');
  const fit = () => search.setViewMode(phone.matches ? 'fullscreen' : 'docked');
  phone.addEventListener('change', fit);
  fit();
}
