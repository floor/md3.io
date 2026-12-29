export const parts = { segments: 'm-segmented-button', lists: 'm-list[data-for]*' };

// A segment chosen shows its own list.
export function showPlace({ segments, lists }) {
  segments.on('change', ({ value: [chosen] }) => {
    for (const list of lists) list.element.hidden = list.element.dataset.for !== chosen;
  });
}
