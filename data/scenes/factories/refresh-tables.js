export const parts = { button: '[data-does="start"]', list: 'm-list', waiting: '[data-state="wait"]' };

// Refresh looks for the times again, the list still there under the indicator. The pause stands for your own request.
export function refreshTables({ button, list, waiting }) {
  const times = ['19:00', 'Full', '19:30', '20:15', '18:45', '21:00', '20:30', 'Full', '19:45', '20:00', '21:15'];
  let request = 0, turn = 0;
  const refresh = () => {
    clearTimeout(request);
    waiting.hidden = false;
    request = setTimeout(() => {
      turn += 3;
      list.getAllItems().forEach((table, index) => { table.trailing = { type: 'text', content: times[(index + turn) % times.length] }; });
      list.refresh();
      waiting.hidden = true;
    }, 2800);
  };
  button.on('click', refresh);
  refresh();
}
