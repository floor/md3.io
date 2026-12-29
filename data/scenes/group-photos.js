// The button puts the photos under the places they were taken, or back with the newest first; so does the tooltip's Try it.
function groupPhotos(app, signal) {
  const library = app.querySelector('[data-library]'), button = app.querySelector('#tooltip-target');
  const tooltip = app.querySelector('m-tooltip');
  const photos = [...library.querySelectorAll('img')], places = [...library.querySelectorAll('[data-heading]')];
  let grouped = false;
  const group = () => {
    grouped = !grouped;
    for (const place of places) place.hidden = !grouped;
    library.append(...(grouped
      ? places.flatMap((place) => [place, ...photos.filter((photo) => photo.dataset.place === place.dataset.heading)])
      : photos));
    button.textContent = grouped ? 'Newest first' : 'Group by place';
    tooltip.hide();
  };
  button.addEventListener('click', group, { signal });
  tooltip.actions = [
    { label: 'Try it', onClick: group },
    { label: 'Not now', onClick: () => tooltip.hide() },
  ];
}
