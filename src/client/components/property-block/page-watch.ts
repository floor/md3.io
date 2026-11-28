// One watcher on the page's root for every block: the theme, the mode and the framework live there as
// attributes (site.ts, docs-frameworks.ts). Blocks subscribe; the observer runs while one listens.
type Listener = () => void;
const listeners = new Set<Listener>();
let observer: MutationObserver | null = null;

export function watchPage(listener: Listener): () => void {
  listeners.add(listener);
  if (!observer) {
    observer = new MutationObserver(() => { for (const each of listeners) each(); });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-theme-mode', 'data-framework'] });
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) { observer?.disconnect(); observer = null; }
  };
}

const root = () => document.documentElement;
export const pageMode = (): 'light' | 'dark' => (root().dataset.themeMode === 'dark' ? 'dark' : 'light');
export const pageTheme = (): string => root().dataset.theme ?? '';
export const pageFramework = (): string => root().dataset.framework ?? 'vanilla';
