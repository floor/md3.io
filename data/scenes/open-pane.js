// A row or a card pressed opens the detail: beside the list, or in its place where one pane shows; Back returns to the list.
export function openPane(app, signal) {
  const scaffold = app.querySelector('m-scaffold');
  const mark = () => {
    const beside = scaffold.visible?.length > 1;
    for (const back of app.querySelectorAll('[data-scaffold-back]')) back.hidden = beside;
  };
  const open = () => {
    scaffold.show('detail');
    mark();
  };
  app.addEventListener('activate', (event) => {
    if (event.target.closest('[data-opens-detail]')) open();
  }, { signal });
  app.addEventListener('click', (event) => {
    if (event.target.closest('[data-opens-detail] m-card[clickable]')) open();
    else if (event.target.closest('[data-scaffold-back]')) scaffold.dismiss();
  }, { signal });
  scaffold.addEventListener('sizechange', mark, { signal });
  requestAnimationFrame(mark);
}
