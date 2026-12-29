export const parts = { progress: 'm-progress', photos: 'img*', title: '[data-task]', left: '[data-left]', pause: '[data-does="pause"]', cancel: '[data-does="cancel"]' };

// Sends the photos, one progress for all of them: each shows in full once it is sent. The steps stand for your own upload.
export function uploadPhotos({ progress, photos, title, left, pause, cancel }) {
  let value = progress.getValue(), timer = 0;

  const show = () => {
    const sent = Math.floor((value / 100) * photos.length);
    progress.setValue(value);
    photos.forEach((photo, index) => photo.classList.toggle('is-sent', index < sent));
    left.textContent = `${sent} of ${photos.length} sent`;
  };
  const say = (headline, action) => {
    title.textContent = headline;
    pause.setText(action);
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

  pause.on('click', () => {
    if (timer) {
      stop();
      say('Upload paused', 'Resume');
      return;
    }
    if (value === 100) value = 0;
    go();
  });
  cancel.on('click', () => {
    stop();
    value = 0;
    show();
    say('Upload cancelled', 'Send again');
  });
  show();
  go();
}
