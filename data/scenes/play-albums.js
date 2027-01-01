import albums from '../../assets/playground/music.json';

// An album pressed plays from its first song, and Next goes on from there. A decade chosen leaves its albums in the feed.
// The Play button is a toggle: on its change, start or pause your own audio element.
export function playAlbums(app, signal) {
  const cards = [...app.querySelectorAll('m-card')], play = app.querySelector('[data-player-play]');
  let album = albums[0], at = 0;
  const show = () => {
    app.querySelector('[data-player-cover]').src = album.cover;
    app.querySelector('[data-player-song]').textContent = album.songs[at].title;
    app.querySelector('[data-player-artist]').textContent = album.artist;
  };
  const start = (next, song = 0) => {
    album = next;
    at = song;
    show();
    play.selected = true;
  };
  cards.forEach((card, index) => card.addEventListener('click', () => start(albums[index]), { signal }));
  app.querySelector('[data-player-next]').addEventListener('click', () => {
    if (album.songs[at + 1]) start(album, at + 1);
    else start(albums[(albums.indexOf(album) + 1) % albums.length]);
  }, { signal });
  app.querySelector('m-chips').addEventListener('change', (event) => {
    const decade = event.detail.value;
    cards.forEach((card, index) => { card.hidden = !!decade && `${String(albums[index].year).slice(0, 3)}0s` !== decade; });
  }, { signal });
  show();
}
