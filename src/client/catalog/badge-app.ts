// The badge page's news app (src/server/badge-screens.ts): its notifications open over it, and once seen their dot goes.
import { $, pressed } from './app-rows';

export const runNewsApp = (visual?: Element): void | (() => void) => {
  const app = visual?.querySelector<HTMLElement>('[data-news-app]');
  if (!app) return;
  void import('./scaffold').then(scene => scene.define());
  void import('./app-bar').then(scene => scene.define());
  const stop = new AbortController(), screen = $(app, ':scope > m-scaffold'), updates = $(app, '[data-updates]');
  let opener: HTMLElement | null = null;
  const show = (shown: boolean) => {
    updates.hidden = !shown;
    screen.inert = shown;
    (shown ? $(updates, '[data-updates-back]') : opener)?.focus({ preventScroll: true });
  };
  app.addEventListener('click', event => {
    const button = pressed(event, '[data-opens-updates]');
    if (button) {
      opener = button;
      button.parentElement!.querySelector('m-badge')?.remove();
      button.setAttribute('aria-label', 'Notifications');
      show(true);
    } else if (pressed(event, '[data-updates-back]')) show(false);
  }, { signal: stop.signal });
  updates.addEventListener('keydown', event => { if (event.key === 'Escape') show(false); }, { signal: stop.signal });
  return () => stop.abort();
};
