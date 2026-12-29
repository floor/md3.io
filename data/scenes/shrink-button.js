// The button keeps only its icon while the list goes down, and has its label again on the way up.
function shrinkButton(app, signal) {
  const button = app.querySelector('m-extended-fab');
  let last = 0;
  customElements.whenDefined('m-scaffold').then(() => {
    // The scaffold's own pane scrolls.
    app.querySelector('m-scaffold').shadowRoot.addEventListener('scroll', (event) => {
      const top = event.target.scrollTop;
      if (top > 0 && Math.abs(top - last) < 10) return;
      if (top > last) button.collapse();
      else button.expand();
      last = top;
    }, { capture: true, passive: true, signal });
  });
}
