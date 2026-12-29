export const parts = { tracks: '[data-tracks]@tracks', queue: '[data-queue]?', cover: '[data-player="cover"]', title: '[data-player="title"]', artist: '[data-player="artist"]', time: '[data-player="time"]', total: '[data-player="total"]', position: 'm-slider', like: 'm-icon-button[aria-label="Like"]', previous: 'm-icon-button[aria-label="Previous"]', play: 'm-icon-button[aria-label="Play"]', next: 'm-icon-button[aria-label="Next"]' };

// Plays, seeks and changes track. The clock stands for your own audio element.
export function playTracks({ tracks, queue, cover, title, artist, time, total, position, like, previous, play, next }) {
  const liked = tracks.map((track, index) => index === 0);
  const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  let current = 0, seconds = position.getValue(), timer = 0;

  const seek = (to) => {
    seconds = to;
    position.setValue(to, false);
    time.textContent = clock(to);
  };
  const show = (index) => {
    current = (index + tracks.length) % tracks.length;
    const track = tracks[current];
    title.textContent = track.title;
    artist.textContent = track.artist;
    total.textContent = clock(track.length);
    Object.assign(cover, { src: track.cover, alt: track.alt });
    position.setMax(track.length);
    if (liked[current]) like.select();
    else like.deselect();
    queue?.setSelection([String(current)]);
    seek(0);
  };
  const toggle = () => {
    clearInterval(timer);
    timer = timer ? 0 : setInterval(() => (seconds + 1 < tracks[current].length ? seek(seconds + 1) : show(current + 1)), 1000);
    play.setIcon(timer ? pauseFillIcon : playArrowFillIcon);
    play.setAriaLabel(timer ? 'Pause' : 'Play');
  };

  play.on('click', toggle);
  // A song is played as it is pressed; pressed again, from its start.
  queue?.on('select', (event) => {
    event.preventDefault();
    show(Number(event.item.id));
    if (!timer) toggle();
  });
  previous.on('click', () => (seconds > 3 ? seek(0) : show(current - 1)));
  next.on('click', () => show(current + 1));
  like.on('change', ({ selected }) => { liked[current] = selected; });
  position.on('input', ({ value }) => {
    seconds = value;
    time.textContent = clock(value);
  });
}
