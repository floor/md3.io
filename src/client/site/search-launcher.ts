// The page's search: the trigger, the shortcut and the modal; material's Search loads into it.
const dialog = document.querySelector<HTMLDialogElement>('#search-dialog');
const place = document.querySelector<HTMLElement>('#search-place');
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

if (dialog && place) {
  let returnFocus: HTMLElement | null = null;
  // Keys typed before the search is in: it opens on them.
  let typed = '';
  let ready = false;
  const load = async () => {
    const { createSiteSearch } = await import('./search');
    return createSiteSearch(dialog, place, close);
  };
  let loading: ReturnType<typeof load> | undefined;
  const loadSearch = () => loading ??= load().then(search => { ready = true; return search; }).catch(error => {
    loading = undefined;
    console.error('Could not load site search:', error);
    throw error;
  });
  for (const intent of ['pointerenter', 'focusin'] as const) {
    trigger?.addEventListener(intent, () => void loadSearch().catch(() => {}), { once: true });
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

  // A phone's keyboard leaves the results the rest of the window.
  const viewport = window.visualViewport;
  const resize = () => { if (dialog.open && viewport) dialog.style.setProperty('--search-viewport-height', `${viewport.height}px`); };
  viewport?.addEventListener('resize', resize);

  const open = (query = ''): void => {
    if (dialog.open || document.querySelector('dialog:modal')) return;
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    typed = query;
    dialog.showModal();
    resize();
    void loadSearch().then(search => { if (dialog.open) search.open(typed); typed = ''; }, close);
  };
  dialog.addEventListener('keydown', event => {
    if (ready || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key.length === 1) typed += event.key;
    else if (event.key === 'Backspace') typed = typed.slice(0, -1);
  });
  const close = (): void => {
    if (dialog.open) dialog.close();
  };
  // Escape, the search's back button, a click outside, a result: all end here.
  dialog.addEventListener('close', () => {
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
  // The dialog fills the viewport; a click on it, before the search is in, is outside.
  dialog.addEventListener('click', event => { if (event.target === dialog) close(); });

  // /?q=term opens the search on that term: the home page's SearchAction (src/server/seo.ts).
  // The address loses the query, so a reload does not open it again.
  const params = new URLSearchParams(location.search);
  const query = params.get('q')?.trim();
  if (query) {
    open(query);
    params.delete('q');
    history.replaceState(history.state, '', `${location.pathname}${params.size ? `?${params}` : ''}${location.hash}`);
  }
}
