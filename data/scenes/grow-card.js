// A card pressed grows into its album: its photo moves and widens into the page's, and the rest fades. Back returns it.
export function growCard(app, signal) {
  const home = app.querySelector('m-scaffold'), page = app.querySelector('[data-album-page]'), back = page.querySelector('[data-back]');
  const cards = [...home.querySelectorAll('m-card')], albums = [...page.querySelectorAll('[data-record]')];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let open = 0, shown = false, moves = [];

  // The card's photo as a place and a cut of the page's, which shows the same picture larger.
  const onCard = (small, large) => {
    const from = small.getBoundingClientRect(), to = large.getBoundingClientRect(), drawn = to.width / large.offsetWidth;
    const scale = Math.max(from.width / to.width, from.height / to.height);
    const x = (from.left + from.width / 2 - to.left - to.width / 2) / drawn, y = (from.top + from.height / 2 - to.top - to.height / 2) / drawn;
    const cut = (size, part) => Math.max(0, (size - part / drawn / scale) / 2);
    return {
      transform: `translate(${x}px, ${y}px) scale(${scale})`,
      clipPath: `inset(${cut(large.offsetHeight, from.height)}px ${cut(large.offsetWidth, from.width)}px round ${12 / scale}px)`,
    };
  };
  const settle = () => {
    for (const move of moves) move.cancel();
    moves = [];
    for (const card of cards) card.querySelector('img').style.visibility = '';
    page.hidden = !shown;
    home.style.visibility = shown ? 'hidden' : '';
  };
  const show = (next) => {
    settle();
    shown = next;
    page.hidden = false;
    home.style.visibility = '';
    home.inert = shown;
    const small = cards[open].querySelector('img'), large = albums[open].querySelector('img');
    const move = (element, away, duration, delay = 0, easing = 'linear') =>
      moves.push(element.animate(shown ? [away, {}] : [{}, away], { duration, delay, easing, fill: 'both' }));
    if (still.matches) move(page, { opacity: 0 }, 150);
    else {
      const place = onCard(small, large);
      small.style.visibility = 'hidden';
      if (shown) move(large, place, 500, 0, 'cubic-bezier(0.05, 0.7, 0.1, 1)');
      else move(large, place, 300, 0, 'cubic-bezier(0.2, 0, 0, 1)');
      // One screen leaves before the other comes in, so their words never lie over each other.
      move(page, { backgroundColor: 'transparent' }, shown ? 120 : 220, shown ? 0 : 80);
      for (const part of page.querySelectorAll('[data-fades]')) move(part, { opacity: 0 }, shown ? 350 : 80, shown ? 120 : 0);
    }
    moves[0].onfinish = settle;
    (shown ? back : cards[open]).focus({ preventScroll: true });
  };
  cards.forEach((card, index) => card.addEventListener('click', () => {
    open = index;
    albums.forEach((album, at) => { album.hidden = at !== index; });
    show(true);
  }, { signal }));
  back.addEventListener('click', () => show(false), { signal });
  page.addEventListener('keydown', (event) => { if (event.key === 'Escape') show(false); }, { signal });

  // One album plays at a time, from the song pressed or its first.
  const plays = albums.map(album => album.querySelector('[data-listen]')), songs = albums.map(album => album.querySelector('m-list'));
  const playOnly = (index) => plays.forEach((play, at) => { play.selected = at === index; });
  albums.forEach((_, index) => {
    let song = '0';
    plays[index].addEventListener('change', (event) => {
      if (!event.detail.selected) return;
      songs[index].value = song;
      playOnly(index);
    }, { signal });
    songs[index].addEventListener('change', (event) => {
      song = String(event.detail.value ?? song);
      songs[index].value = song;
      playOnly(index);
    }, { signal });
  });
}
