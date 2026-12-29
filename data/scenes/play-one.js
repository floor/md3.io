// One plays at a time, and its button shows what stops it.
function playOne(app, signal) {
  let playing;
  const set = (button, on) => {
    button.setAttribute('icon', on ? pauseCircleIcon : playCircleIcon);
    button.setAttribute('aria-label', `${on ? 'Pause' : 'Play'} ${button.dataset.play}`);
  };
  app.addEventListener('click', (event) => {
    // The list keeps its rows' buttons in its own root: the one pressed is on the event's path.
    const button = event.composedPath().find((node) => node.dataset?.play);
    if (!button) return;
    if (playing) set(playing, false);
    playing = playing === button ? undefined : button;
    if (playing) set(playing, true);
  }, { signal });
}
