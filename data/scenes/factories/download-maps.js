export const parts = { list: 'm-list', progress: 'm-progress', title: '[data-task]', left: '[data-left]', pause: '[data-does="pause"]', skip: '[data-does="cancel"]' };

// One map comes down at a time, at the top; the others wait their turn in the list. The steps stand for your own download.
export function downloadMaps({ list, progress, title, left, pause, skip }) {
  const maps = list.getAllItems();
  let at = 0, value = progress.getValue(), timer = 0;

  const say = (state) => {
    maps[at].supportingText = `${maps[at].size} MB · ${state}`;
    list.refresh();
  };
  const stop = () => {
    clearInterval(timer);
    timer = 0;
  };
  const next = (state) => {
    say(state);
    at += 1;
    value = 0;
    if (at < maps.length) return go();
    stop();
    title.textContent = 'All maps are here';
    left.textContent = 'They open without a connection';
    skip.element.hidden = pause.element.hidden = true;
  };
  const go = () => {
    const { headline, size } = maps[at];
    stop();
    say('Downloading');
    title.textContent = headline;
    pause.setText('Pause');
    timer = setInterval(() => {
      value = Math.min(100, value + 3);
      progress.setValue(value);
      left.textContent = `${Math.round((size * value) / 100)} of ${size} MB`;
      if (value === 100) next('On this phone');
    }, 300);
  };

  pause.on('click', () => {
    if (!timer) return go();
    stop();
    say('Paused');
    pause.setText('Resume');
  });
  skip.on('click', () => next('Skipped'));
  go();
}
