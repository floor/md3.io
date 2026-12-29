export const parts = { search: 'm-search', list: 'm-list', none: '[data-search-none]' };

// What is typed narrows the list and the suggestions; so does a suggestion chosen.
export function searchRecipes({ search, list, none }) {
  const rows = [...list.getAllItems()], recent = search.getSuggestions();
  const narrow = (value) => {
    const query = value.trim().toLowerCase();
    const found = rows.filter(({ headline, supportingText }) => `${headline} ${supportingText}`.toLowerCase().includes(query));
    list.getAllItems().splice(0, Infinity, ...found);
    list.refresh();
    list.element.hidden = !found.length;
    none.hidden = found.length > 0;
    return found;
  };
  search.on('input', ({ value }) => {
    const found = narrow(value);
    search.setSuggestions(value.trim() ? found.slice(0, 6).map(({ headline }) => ({ text: headline, value: headline })) : recent);
  });
  for (const event of ['suggestionSelect', 'submit']) search.on(event, ({ value }) => narrow(value));
}
