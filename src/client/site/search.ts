// The site's search: material's Search in the page's modal, over the site index.
import createSearch, { type SearchSuggestion } from 'material/components/search';

interface Result { title: string; url: string; section: string; snippet: string }
interface Page extends SearchSuggestion { url: string }

/** material's sheet for Search, in the search's own shadow root: the site's reset would undo its layers. */
const loadSheet = (root: ShadowRoot, href: string) => new Promise<void>((resolve, reject) => {
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href });
  link.addEventListener('load', () => resolve(), { once: true });
  link.addEventListener('error', () => { link.remove(); reject(new Error('Search styles did not load')); }, { once: true });
  root.append(link);
});

/** The rail's destinations: what an empty search offers, and each section's icon. */
const destinations = (): Page[] => [...document.querySelectorAll('m-navigation-rail-item')]
  .map(item => ({ text: item.textContent!.trim(), url: item.getAttribute('href') ?? '', icon: item.getAttribute('icon') ?? '' }))
  .filter(item => item.url && item.url !== '/');

export async function createSiteSearch(dialog: HTMLDialogElement, place: HTMLElement, close: () => void) {
  const root = place.shadowRoot ?? place.attachShadow({ mode: 'open' });
  await loadSheet(root, dialog.dataset.styles!);
  const start = destinations();
  const icons = new Map(start.map(page => [page.text, page.icon]));
  let pages: Page[] = start;
  // The query the list answers: Enter waits for the current one.
  let answered = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  let request: AbortController | null = null;

  const go = (page: Page | undefined) => { if (page) { close(); location.href = page.url; } };
  // material's Search counts its results aloud, and says nothing when there are none.
  const status = dialog.querySelector('[role=status]')!;
  const show = (query: string, next: Page[]) => {
    answered = query;
    pages = next;
    search.setSuggestions(pages);
    status.textContent = query && !next.length ? `No results for “${query}”` : '';
  };

  const search = createSearch({
    placeholder: 'Search components and docs', fullWidth: true, collapseOnBlur: false, suggestions: start,
    onInput: ({ value }) => {
      clearTimeout(timer);
      const query = value.trim();
      if (query) timer = setTimeout(() => void find(query), 150);
      else { request?.abort(); show('', start); }
    },
    onSuggestionSelect: ({ suggestion }) => go(suggestion as Page | undefined),
    // Enter with no result chosen opens the first one.
    onSubmit: ({ value }) => {
      const query = value.trim();
      clearTimeout(timer);
      if (query) void (answered === query ? Promise.resolve(true) : find(query)).then(done => { if (done) go(pages[0]); });
    },
    onCollapse: close,
  });

  async function find(query: string): Promise<boolean> {
    request?.abort();
    const own = request = new AbortController();
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: own.signal });
      const { results } = await response.json() as { results: Result[] };
      if (own.signal.aborted) return false;
      show(query, results.map(result => ({ text: result.title, supportingText: result.snippet, group: result.section, icon: icons.get(result.section), url: result.url })));
      return results.length > 0;
    }
    catch (error) {
      if ((error as Error).name !== 'AbortError') console.error('Search failed:', error);
      return false;
    }
  }

  root.append(search.element);
  dialog.addEventListener('close', () => {
    // The close event is queued: a shortcut pressed straight after Escape can open the dialog again before it
    // arrives. That session has begun, and collapsing the search now would close it (onCollapse).
    if (dialog.open) return;
    clearTimeout(timer);
    request?.abort();
    search.collapse();
    search.setValue('');
    show('', start);
  });
  return {
    open(query: string): void {
      search.expand();
      if (query) { search.setValue(query); void find(query); }
    },
  };
}
