// One map comes down at a time, at the top; the others wait their turn in the list. The steps stand for your own download.
function downloadMaps(app, signal) {
  const progress = app.querySelector('m-progress');
  const maps = [...app.querySelector('m-list').children];
  const title = app.querySelector('[data-task]'), left = app.querySelector('[data-left]');
  const pause = app.querySelector('[data-does="pause"]'), skip = app.querySelector('[data-does="cancel"]');
  let at = 0, value = progress.value, timer = 0;

  const size = () => Number(maps[at].dataset.size);
  const say = (state) => maps[at].setAttribute('supporting-text', `${size()} MB · ${state}`);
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
    skip.hidden = pause.hidden = true;
  };
  const go = () => {
    stop();
    say('Downloading');
    title.textContent = maps[at].getAttribute('headline');
    pause.textContent = 'Pause';
    timer = setInterval(() => {
      value = Math.min(100, value + 3);
      progress.value = value;
      left.textContent = `${Math.round((size() * value) / 100)} of ${size()} MB`;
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
