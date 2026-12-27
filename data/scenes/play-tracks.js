// Plays, seeks and changes track. The clock stands for your own audio element.
function playTracks(app, signal) {
  const root = app.closest('[data-tracks]') ?? app.querySelector('[data-tracks]');
  const tracks = JSON.parse(root.dataset.tracks);
  const part = (name) => root.querySelector(`[data-player="${name}"]`);
  const button = (label) => root.querySelector(`m-icon-button[aria-label="${label}"]`);
  const queue = root.querySelector('[data-queue]'), slider = root.querySelector('m-slider'), play = button('Play'), like = button('Like');
  const liked = tracks.map((track, index) => index === 0);
  const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  let current = 0, seconds = slider.value, timer = 0;

  const seek = (to) => {
    seconds = to;
    slider.value = to;
    part('time').textContent = clock(to);
  };
  const show = (index) => {
    current = (index + tracks.length) % tracks.length;
    const track = tracks[current];
    part('title').textContent = track.title;
    part('artist').textContent = track.artist;
    part('total').textContent = clock(track.length);
    Object.assign(part('cover'), { src: track.cover, alt: track.alt });
    slider.setAttribute('max', track.length);
    like.selected = liked[current];
    if (queue) queue.value = String(current);
    seek(0);
  };

  play.addEventListener('click', () => {
    clearInterval(timer);
    timer = timer ? 0 : setInterval(() => (seconds + 1 < tracks[current].length ? seek(seconds + 1) : show(current + 1)), 1000);
    play.setAttribute('icon', timer ? pauseFillIcon : playArrowFillIcon);
    play.setAttribute('aria-label', timer ? 'Pause' : 'Play');
  }, { signal });
  // A song is played as it is pressed; pressed again, from its start.
  queue?.addEventListener('change', (event) => {
    show(Number(event.detail.value ?? current));
    if (!timer) play.click();
  }, { signal });
  button('Previous').addEventListener('click', () => (seconds > 3 ? seek(0) : show(current - 1)), { signal });
  button('Next').addEventListener('click', () => show(current + 1), { signal });
  like.addEventListener('change', (event) => { liked[current] = event.detail.selected; }, { signal });
  slider.addEventListener('input', (event) => {
    seconds = event.detail.value;
    part('time').textContent = clock(seconds);
  }, { signal });
  signal?.addEventListener('abort', () => clearInterval(timer));
}
