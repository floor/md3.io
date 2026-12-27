// Opens the album chosen in the rail: its name in the bar, and the indicator until its photos can be drawn.
function openAlbums(app, signal) {
  const rail = app.querySelector('m-navigation-rail');
  const waiting = app.querySelector('[data-state="wait"]');
  const albums = [...app.querySelectorAll('[data-album]')];
  let asked = 0;

  const open = async (name) => {
    const mine = ++asked;
    const album = albums.find((item) => item.dataset.album === name);
    app.querySelector('m-app-bar').setAttribute('headline', name);
    for (const item of albums) item.hidden = true;
    waiting.hidden = false;
    await Promise.all([...album.querySelectorAll('img')].map((photo) => photo.decode().catch(() => {})));
    // Another album was chosen meanwhile, or the page is gone.
    if (mine !== asked || signal?.aborted) return;
    waiting.hidden = true;
    album.hidden = false;
  };

  rail.addEventListener('change', (event) => open(event.detail.value), { signal });
  open(rail.value);
}
