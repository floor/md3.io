export const parts = { library: '[data-library]', photos: '[data-library] img*', places: '[data-heading]*', button: 'm-button', tooltip: 'm-tooltip' };

// The button puts the photos under the places they were taken, or back with the newest first; so does the tooltip's Try it.
export function groupPhotos({ library, photos, places, button, tooltip }) {
  let grouped = false;
  const group = () => {
    grouped = !grouped;
    for (const place of places) place.hidden = !grouped;
    library.append(...(grouped
      ? places.flatMap((place) => [place, ...photos.filter((photo) => photo.dataset.place === place.dataset.heading)])
      : photos));
    button.setText(grouped ? 'Newest first' : 'Group by place');
    tooltip.hide();
  };
  button.on('click', group);
  tooltip.setActions([
    { label: 'Try it', onClick: group },
    { label: 'Not now', onClick: () => tooltip.hide() },
  ]);
}
