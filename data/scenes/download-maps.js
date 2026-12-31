// The map shows as it comes down; the city's other parts wait their turn in the list. The steps stand for your own download.
function downloadMaps(app, signal) {
  const progress = app.querySelector('m-progress');
  const kept = [...app.querySelector('m-list').children];
  const title = app.querySelector('[data-task]'), left = app.querySelector('[data-left]');
  const pause = app.querySelector('[data-does="pause"]'), skip = app.querySelector('[data-does="cancel"]');
  const map = app.querySelector('[data-map]');
  let at = 0, value = progress.value, timer = 0;

  const size = () => Number(kept[at].dataset.size);
  const say = (state) => kept[at].setAttribute('supporting-text', `${size()} MB · ${state}`);
  const show = () => {
    progress.value = value;
    left.textContent = `${Math.round((size() * value) / 100)} of ${size()} MB`;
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
    skip.hidden = pause.hidden = true;
  };
  const go = () => {
    stop();
    say('Downloading');
    title.textContent = kept[at].getAttribute('headline');
    pause.textContent = 'Pause';
    show();
    timer = setInterval(() => {
      value = Math.min(100, value + 3);
      show();
      if (value === 100) next('On this phone');
    }, 300);
  };

  pause.addEventListener('click', () => {
    if (!timer) return go();
    stop();
    say('Paused');
    pause.textContent = 'Resume';
  }, { signal });
  skip.addEventListener('click', () => next('Skipped'), { signal });
  go();
  signal?.addEventListener('abort', stop);
}
