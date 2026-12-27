// Sends the photos, one progress for all of them: each shows in full once it is sent. The steps stand for your own upload.
function uploadPhotos(app, signal) {
  const progress = app.querySelector('m-progress');
  const photos = [...app.querySelectorAll('img')];
  const title = app.querySelector('[data-task]'), left = app.querySelector('[data-left]');
  const pause = app.querySelector('[data-does="pause"]');
  let value = 0, timer = 0;

  const show = () => {
    const sent = Math.floor((value / 100) * photos.length);
    progress.value = value;
    photos.forEach((photo, index) => photo.classList.toggle('is-sent', index < sent));
    left.textContent = `${sent} of ${photos.length} sent`;
  };
  const say = (headline, action) => {
    title.textContent = headline;
    pause.textContent = action;
  };
  const stop = () => {
    clearInterval(timer);
    timer = 0;
  };
  const go = () => {
    say(`Uploading ${photos.length} photos`, 'Pause');
    timer = setInterval(() => {
      value = Math.min(100, value + 2);
      show();
      if (value < 100) return;
      stop();
      say('All photos are sent', 'Send again');
    }, 300);
  };

  pause.addEventListener('click', () => {
    if (timer) {
      stop();
      say('Upload paused', 'Resume');
      return;
    }
    if (value === 100) value = 0;
    go();
  }, { signal });
  app.querySelector('[data-does="cancel"]').addEventListener('click', () => {
    stop();
    value = 0;
    show();
    say('Upload cancelled', 'Send again');
  }, { signal });
  value = progress.value;
  show();
  go();
  signal?.addEventListener('abort', stop);
}
