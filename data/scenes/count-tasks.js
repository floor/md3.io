// How many tasks are done, under the title.
function countTasks(app) {
  const list = app.querySelector('m-list');
  list.addEventListener('change', () => {
    // The list keeps its rows' checkboxes in its own root.
    const checks = [...(list.shadowRoot ?? list).querySelectorAll('m-checkbox')];
    app.querySelector('[data-tasks-done]').textContent = `${checks.filter((check) => check.checked).length} of ${checks.length} done`;
  });
}
