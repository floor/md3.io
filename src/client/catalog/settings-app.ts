// The list page's settings (src/server/settings-screens.ts): a row pressed opens its page over them, which keeps what is
// switched there. Airplane mode turns the other connections off, and back on after it.
import { $, pressed } from './app-rows';

type Switch = HTMLElement & { checked: boolean };

export const runSettingsApp = (visual?: Element): void | (() => void) => {
  const app = visual?.querySelector<HTMLElement>('[data-settings-app]');
  if (!app) return;
  void import('./scaffold').then(scene => scene.define());
  void import('./app-bar').then(scene => scene.define());
  void import('./icon-button').then(scene => scene.define(visual));
  void import('./switch').then(scene => scene.define());
  const stop = new AbortController(), { signal } = stop;
  const screen = $(app, ':scope > m-scaffold'), opened = $(app, '[data-settings-open]'), rows = $(opened, '[data-settings-rows]');
  const pages = new Map<string, Element>();
  let opener: HTMLElement | null | undefined;
  const show = (shown: boolean) => {
    opened.hidden = !shown;
    screen.inert = shown;
    (shown ? $(opened, '[data-settings-back]') : opener)?.focus({ preventScroll: true });
  };
  app.addEventListener('activate', event => {
    const list = event.target as HTMLElement & { value: string | null };
    const value = (event as CustomEvent<{ value: string }>).detail?.value;
    const template = [...app.querySelectorAll<HTMLTemplateElement>('template[data-settings-page]')].find(one => one.dataset.settingsPage === value);
    if (!list.matches('m-list') || !template) return;
    list.value = null;
    opener = list.shadowRoot?.activeElement as HTMLElement | null;
    const page = pages.get(value) ?? (template.content.cloneNode(true) as DocumentFragment).firstElementChild!;
    pages.set(value, page);
    $(opened, 'm-app-bar').setAttribute('headline', value);
    rows.replaceChildren(page);
    show(true);
  }, { signal });
  // The list keeps a row's own switch in its root.
  const connections = $(screen, 'm-list[aria-label="Connections"]');
  const connection = (name: string) => (connections.shadowRoot ?? connections).querySelector<Switch>(`m-switch[aria-label="${name}"]`)!;
  let before: boolean[] = [];
  connections.addEventListener('change', event => {
    const changed = event.composedPath().find((node): node is Switch => node instanceof HTMLElement && node.localName === 'm-switch');
    if (changed?.getAttribute('aria-label') !== 'Airplane mode') return;
    const others = ['Wi-Fi', 'Bluetooth'].map(connection);
    if (changed.checked) before = others.map(other => other.checked);
    for (const [at, other] of others.entries()) other.checked = !changed.checked && (before[at] ?? false);
  }, { signal });
  app.addEventListener('click', event => { if (pressed(event, '[data-settings-back]')) show(false); }, { signal });
  opened.addEventListener('keydown', event => { if (event.key === 'Escape') show(false); }, { signal });
  return () => stop.abort();
};
