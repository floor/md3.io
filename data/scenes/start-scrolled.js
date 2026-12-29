// It opens a little down its list, so the bar shows the colour it takes over one that scrolled.
function startScrolled(app) {
  requestAnimationFrame(() => app.querySelector('[data-start-scroll]').scrollTo(0, 120));
}
