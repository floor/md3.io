export const parts = { map: '[data-map]', list: 'm-list', progress: 'm-progress', title: '[data-task]', left: '[data-left]', pause: '[data-does="pause"]', skip: '[data-does="cancel"]' };

// The map shows as it comes down; the city's other parts wait their turn in the list. The steps stand for your own download.
export function downloadMaps({ map, list, progress, title, left, pause, skip }) {
  const kept = list.getAllItems();
  let at = 0, value = progress.getValue(), timer = 0;

  const say = (state) => {
    kept[at].supportingText = `${kept[at].size} MB · ${state}`;
    list.refresh();
  };
  const show = () => {
    const { size } = kept[at];
    progress.setValue(value);
    left.textContent = `${Math.round((size * value) / 100)} of ${size} MB`;
    if (at === 0) map.style.setProperty('--here', `${value}%`);
  };
  const stop = () => {
    clearInterval(timer);
    timer = 0;
  };
  const next = (state) => {
    say(state);
    at += 1;
    value = 0;
    if (at < kept.length) return go();
    stop();
    title.textContent = 'Rome is on this phone';
    left.textContent = 'It opens without a connection';
    skip.element.hidden = pause.element.hidden = true;
  };
  const go = () => {
    stop();
    say('Downloading');
    title.textContent = kept[at].headline;
    pause.setText('Pause');
    show();
    timer = setInterval(() => {
      value = Math.min(100, value + 3);
      show();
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
