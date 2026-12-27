// What is typed narrows the list and the suggestions; so does a suggestion chosen.
function searchRecipes(app, signal) {
  const search = app.querySelector('m-search'), list = app.querySelector('m-list'), none = app.querySelector('[data-search-none]');
  const rows = [...list.children], recent = [...search.querySelectorAll('m-search-suggestion')];
  const narrow = (value) => {
    const query = value.trim().toLowerCase();
    const found = rows.filter((row) => `${row.getAttribute('headline')} ${row.getAttribute('supporting-text')}`.toLowerCase().includes(query));
    list.replaceChildren(...found);
    list.hidden = !found.length;
    none.hidden = found.length > 0;
    return found;
  };
  search.addEventListener('input', (event) => {
    const { value } = event.detail ?? {};
    if (value === undefined) return;
    const found = narrow(value);
    search.replaceChildren(...(value.trim() ? found.slice(0, 6).map((row) => {
      const suggestion = document.createElement('m-search-suggestion');
      suggestion.textContent = row.getAttribute('headline');
      suggestion.setAttribute('value', row.getAttribute('headline'));
      return suggestion;
    }) : recent));
  }, { signal });
  for (const type of ['select', 'change']) search.addEventListener(type, (event) => {
    if (event.detail?.value !== undefined) narrow(event.detail.value);
  }, { signal });
}
