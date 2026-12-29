// An album pressed opens its page: its cover grows into the page's, and the rest fades in. Back returns it to its place.
export function openAlbum(app, signal) {
  const home = app.querySelector('m-scaffold'), page = app.querySelector('[data-album-page]'), cover = page.querySelector('[data-cover]');
  const list = page.querySelector('m-list'), play = page.querySelector('[data-listen]'), back = page.querySelector('[data-back]');
  const cards = [...home.querySelectorAll('m-card')], library = JSON.parse(app.dataset.library);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let card = cards[0], shown = false, moves = [];

  const settle = () => {
    for (const move of moves) move.cancel();
    moves = [];
    card.querySelector('img').style.visibility = '';
    page.hidden = !shown;
    home.style.visibility = shown ? 'hidden' : '';
  };
  const show = (next) => {
    shown = next;
    page.hidden = false;
    home.style.visibility = '';
    home.inert = shown;
    const move = (element, away, duration, delay = 0, easing = 'linear') =>
      moves.push(element.animate(shown ? [away, {}] : [{}, away], { duration, delay, easing, fill: 'both' }));
    if (still.matches) move(page, { opacity: 0 }, 150);
    else {
      const small = card.querySelector('img'), from = small.getBoundingClientRect(), to = cover.getBoundingClientRect(), drawn = to.width / cover.offsetWidth;
      const place = { transform: `translate(${(from.left - to.left) / drawn}px, ${(from.top - to.top) / drawn}px) scale(${from.width / to.width})` };
      small.style.visibility = 'hidden';
      if (shown) move(cover, place, 500, 0, 'cubic-bezier(0.05, 0.7, 0.1, 1)');
      else move(cover, place, 300, 0, 'cubic-bezier(0.2, 0, 0, 1)');
      // One screen leaves before the other comes in, so their words never lie over each other.
      move(page, { backgroundColor: 'transparent' }, shown ? 120 : 220, shown ? 0 : 80);
      for (const part of page.querySelectorAll('[data-fades]')) move(part, { opacity: 0 }, shown ? 350 : 80, shown ? 120 : 0);
    }
    moves[0].onfinish = settle;
    (shown ? back : card).focus({ preventScroll: true });
  };
  const open = async (pressed) => {
    settle();
    card = pressed;
    const { title, about, songs } = library[cards.indexOf(card)];
    page.querySelector('[data-album-title]').textContent = title;
    page.querySelector('[data-album-about]').textContent = about;
    list.setAttribute('aria-label', title);
    list.replaceChildren(...songs.map(([song, length], index) => {
      const row = document.createElement('m-list-item');
      for (const [name, value] of Object.entries({ value: index, headline: song, 'trailing-text': length })) row.setAttribute(name, value);
      return row;
    }));
    list.value = null;
    play.selected = false;
    // The photo the card already has, so nothing is waited for.
    const photo = Object.assign(new Image(), { src: card.querySelector('img').currentSrc, alt: '' });
    await photo.decode().catch(() => {});
    if (card !== pressed || signal?.aborted) return;
    cover.replaceChildren(photo);
    page.querySelector('[slot="main"]').scrollTop = 0;
    show(true);
  };
  const close = () => {
    if (!shown) return;
    settle();
    show(false);
  };

  for (const each of cards) each.addEventListener('click', () => open(each), { signal });
  back.addEventListener('click', close, { signal });
  page.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); }, { signal });
  // Play starts the first song; a song pressed plays.
  play.addEventListener('change', (event) => { if (event.detail.selected) list.value ??= '0'; }, { signal });
  list.addEventListener('change', (event) => { if (event.detail.value) play.selected = true; }, { signal });
}
