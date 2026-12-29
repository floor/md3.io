export const parts = { home: 'm-scaffold', cards: 'm-card*', library: '[data-library]@library', page: '[data-album-page]', cover: '[data-cover]', title: '[data-album-title]', about: '[data-album-about]', list: '[data-album-page] m-list', play: '[data-listen]', back: '[data-back]', fading: '[data-fades]*' };

// An album pressed opens its page: its cover grows into the page's, and the rest fades in. Back returns it to its place.
export function openAlbum({ home, cards, library, page, cover, title, about, list, play, back, fading }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const rows = list.getAllItems();
  let card = cards[0], shown = false, moves = [];

  const settle = () => {
    for (const move of moves) move.cancel();
    moves = [];
    card.element.querySelector('img').style.visibility = '';
    page.hidden = !shown;
    home.element.style.visibility = shown ? 'hidden' : '';
  };
  const show = (next) => {
    shown = next;
    page.hidden = false;
    home.element.style.visibility = '';
    home.element.inert = shown;
    const move = (element, away, duration, delay = 0, easing = 'linear') =>
      moves.push(element.animate(shown ? [away, {}] : [{}, away], { duration, delay, easing, fill: 'both' }));
    if (still.matches) move(page, { opacity: 0 }, 150);
    else {
      const small = card.element.querySelector('img'), from = small.getBoundingClientRect(), to = cover.getBoundingClientRect();
      const place = { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` };
      small.style.visibility = 'hidden';
      if (shown) move(cover, place, 500, 0, 'cubic-bezier(0.05, 0.7, 0.1, 1)');
      else move(cover, place, 300, 0, 'cubic-bezier(0.2, 0, 0, 1)');
      // One screen leaves before the other comes in, so their words never lie over each other.
      move(page, { backgroundColor: 'transparent' }, shown ? 120 : 220, shown ? 0 : 80);
      for (const part of fading) move(part, { opacity: 0 }, shown ? 350 : 80, shown ? 120 : 0);
    }
    moves[0].onfinish = settle;
    (shown ? back : card).element.focus({ preventScroll: true });
  };
  const open = async (pressed) => {
    settle();
    card = pressed;
    const album = library[cards.indexOf(card)];
    title.textContent = album.title;
    about.textContent = album.about;
    list.element.setAttribute('aria-label', album.title);
    list.clearSelection();
    rows.splice(0, rows.length, ...album.songs.map(([headline, length], index) => ({ id: String(index), headline, trailing: { type: 'text', content: length } })));
    list.refresh();
    play.deselect();
    // The photo the card already has, so nothing is waited for.
    const photo = Object.assign(new Image(), { src: card.element.querySelector('img').currentSrc, alt: '' });
    await photo.decode().catch(() => {});
    if (card !== pressed) return;
    cover.replaceChildren(photo);
    show(true);
  };
  const close = () => {
    if (!shown) return;
    settle();
    show(false);
  };

  for (const each of cards) each.element.addEventListener('click', () => open(each));
  back.on('click', close);
  page.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
  // Play starts the first song; a song pressed plays.
  play.on('change', ({ selected }) => { if (selected && !list.getSelectedItemIds().length) list.setSelection(['0']); });
  list.on('select', (event) => {
    event.preventDefault();
    list.setSelection([event.item.id]);
    play.select();
  });
}
