export const parts = { cards: 'm-card*', decades: 'm-chips', cover: '[data-player-cover]', title: '[data-player-song]', artist: '[data-player-artist]', play: '[data-player-play]', next: '[data-player-next]' };

// An album pressed plays from its first song, and Next goes on from there. A decade chosen leaves its albums in the feed.
// The Play button is a toggle: on its change, start or pause your own audio element.
export function playAlbums({ cards, decades, cover, title, artist, play, next }) {
  let album = albums[0], at = 0;
  const show = () => {
    cover.src = album.cover;
    title.textContent = album.songs[at].title;
    artist.textContent = album.artist;
  };
  const start = (from, song = 0) => {
    album = from;
    at = song;
    show();
    play.select();
  };
  cards.forEach((card, index) => card.element.addEventListener('click', () => start(albums[index])));
  next.on('click', () => {
    if (album.songs[at + 1]) start(album, at + 1);
    else start(albums[(albums.indexOf(album) + 1) % albums.length]);
  });
  decades.on('change', ({ value: decade }) => {
    cards.forEach((card, index) => { card.element.hidden = !!decade && `${String(albums[index].year).slice(0, 3)}0s` !== decade; });
  });
  show();
}
