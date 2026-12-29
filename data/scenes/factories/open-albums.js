export const parts = { rail: 'm-navigation-rail', bar: 'm-app-bar', waiting: '[data-state="wait"]', albums: '[data-album]*' };

// Opens the album chosen in the rail: its name in the bar, and the indicator until its photos can be drawn.
export function openAlbums({ rail, bar, waiting, albums }) {
  let asked = 0;

  const open = async (name) => {
    const mine = ++asked;
    const album = albums.find((item) => item.dataset.album === name);
    bar.setTitle(name);
    for (const item of albums) item.hidden = true;
    waiting.hidden = false;
    await Promise.all([...album.querySelectorAll('img')].map((photo) => photo.decode().catch(() => {})));
    // Another album was chosen meanwhile.
    if (mine !== asked) return;
    waiting.hidden = true;
    album.hidden = false;
  };

  rail.on('select', ({ id }) => open(id));
  open(rail.getValue());
}
