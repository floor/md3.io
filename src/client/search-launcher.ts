// Open and close immediately, even while the search results module is loading.
const dialog = document.querySelector<HTMLDialogElement>('#search-dialog');
const input = document.querySelector<HTMLInputElement>('#search-input');
const results = document.querySelector<HTMLElement>('#search-results');
const trigger = document.querySelector<HTMLElement>('#search-trigger');
// A page that defines material's button rebuilds the trigger's inner button.
const markTrigger = () => {
  const button = trigger?.shadowRoot?.querySelector('button');
  button?.setAttribute('aria-haspopup', 'dialog');
  button?.setAttribute('aria-keyshortcuts', 'Meta+K Control+K');
  const label = trigger?.getAttribute('aria-label');
  if (label) button?.setAttribute('aria-label', label);
};
void customElements.whenDefined('m-button').then(markTrigger);

if (dialog && input && results) {
  let returnFocus: HTMLElement | null = null;
  let loading: Promise<void> | undefined;
  const loadResults = () => loading ??= import('./search').then(module => {
    module.enableSearchResults(dialog, input, results, close);
  }).catch(error => {
    loading = undefined;
    console.error('Could not load site search:', error);
  });
  for (const intent of ['pointerenter', 'focusin'] as const) {
    trigger?.addEventListener(intent, () => void loadResults(), { once: true });
  }

  // The shortcut hint reads Ctrl K off Apple platforms. The keys are aria-hidden,
  // and their text nodes are "Ctrl" and "K" with no space between them, so the
  // accessible name has to contain that text.
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) {
    const kbd = trigger?.querySelector('.header__search-kbd');
    if (kbd) kbd.innerHTML = '<kbd>Ctrl</kbd><kbd>K</kbd>';
    trigger?.setAttribute('aria-label', 'Search (CtrlK)');
    markTrigger();
  }

  const viewport = window.visualViewport;
  const resizeDialog = () => {
    if (!dialog.open || !viewport) return;
    dialog.style.setProperty('--search-viewport-height', `${viewport.height}px`);
    dialog.style.setProperty('--search-viewport-top', `${viewport.offsetTop}px`);
  };
  viewport?.addEventListener('resize', resizeDialog);
  viewport?.addEventListener('scroll', resizeDialog);

  const open = (): void => {
    if (dialog.open || document.querySelector('dialog:modal')) return;
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    resizeDialog();
    input.focus();
    void loadResults();
  };
  const close = (): void => {
    if (dialog.open) dialog.close();
  };
  // Escape (the dialog's cancel), the Esc button, a click outside, a result: all end here.
  dialog.addEventListener('close', () => {
    input.value = '';
    // The dialog normally restores focus synchronously. The queued close event
    // must leave focus alone if the user has already tabbed to the next control.
    const focused = document.activeElement;
    if (!focused || focused === document.body || dialog.contains(focused)) returnFocus?.focus();
  });

  document.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (dialog.open) close(); else open();
    }
  });
  // Focus returns to the trigger when the dialog closes. Escape is a key, so the browser would
  // draw the keyboard ring even for someone who opened search with the pointer: only a
  // keyboard activation (detail 0) keeps it, until focus next leaves the trigger.
  trigger?.addEventListener('click', event => {
    trigger.toggleAttribute('data-quiet-focus', event.detail > 0);
    open();
  });
  trigger?.addEventListener('focusout', () => {
    if (!dialog.open) trigger.removeAttribute('data-quiet-focus');
  });
  document.querySelector('#search-esc')?.addEventListener('click', close);
  // The dialog fills the viewport; a click on it, not on the panel, is outside.
  dialog.addEventListener('click', event => { if (event.target === dialog) close(); });

  // /?q=term opens the search on that term: the home page's SearchAction (src/server/seo.ts).
  // The address loses the query, so a reload does not open it again.
  const params = new URLSearchParams(location.search);
  const query = params.get('q')?.trim();
  if (query) {
    open();
    input.value = query;
    params.delete('q');
    history.replaceState(history.state, '', `${location.pathname}${params.size ? `?${params}` : ''}${location.hash}`);
  }
}
