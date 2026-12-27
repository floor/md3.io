// How many tasks are done, under the title: a row and its checkbox are one choice of the list's.
function countTasks(app, signal) {
  const list = app.querySelector('m-list');
  list.addEventListener('change', ({ detail }) => {
    app.querySelector('[data-tasks-done]').textContent = `${detail.values.length} of ${list.children.length} done`;
  }, { signal });
}
