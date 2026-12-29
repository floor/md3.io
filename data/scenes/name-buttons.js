// Every icon button says what it does: a plain tooltip each, with its label.
function nameButtons(app, signal) {
  const shown = app.querySelector('m-tooltip');
  for (const button of app.querySelectorAll('m-icon-button:not(#tooltip-target)')) {
    const tooltip = document.createElement('m-tooltip');
    tooltip.setAttribute('text', button.getAttribute('aria-label'));
    tooltip.setAttribute('position', shown.getAttribute('position'));
    app.append(tooltip);
    tooltip.target = button;
    signal?.addEventListener('abort', () => tooltip.remove());
  }
}
