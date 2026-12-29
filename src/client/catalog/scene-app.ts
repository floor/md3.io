// An app at a glance whose script the site runs as the reader copies it (data/scenes): what the example does is written
// once, and what is copied is what was seen to work. The other components the app holds are brought here.
type Module = { define: (visual?: Element) => unknown };
const PARTS: Record<string, () => Promise<Module>> = {
  'm-scaffold': () => import('./scaffold'), 'm-app-bar': () => import('./app-bar'), 'm-icon-button': () => import('./icon-button'),
  'm-button': () => import('./button'), 'm-list': () => import('./list'), 'm-slider': () => import('./slider'),
  'm-navigation-bar': () => import('./navigation-bar'), 'm-bottom-sheet': () => import('./bottom-sheet'), 'm-text-field': () => import('./text-field'),
  'm-navigation-rail': () => import('./navigation-rail'), 'm-card': () => import('./card'), 'm-checkbox': () => import('./checkbox'),
};

/** Starts the script of the figure's app, found by its hook; returns its undo. */
export const runScene = (visual: Element | undefined, hook: string, start: (app: HTMLElement, signal: AbortSignal) => void): void | (() => void) => {
  const app = visual?.querySelector<HTMLElement>(`[${hook}]`);
  if (!app) return;
  for (const [tag, load] of Object.entries(PARTS)) if (app.querySelector(tag)) void load().then(({ define }) => define());
  const stop = new AbortController();
  start(app, stop.signal);
  return () => stop.abort();
};
