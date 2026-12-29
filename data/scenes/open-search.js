// Its view is open from the start.
function openSearch(app) {
  customElements.whenDefined('m-search').then(() => app.querySelector('m-search').show());
}
