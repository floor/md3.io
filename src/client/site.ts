import './site/search-launcher';
import './site/client-navigation';
import './site/release-toolbar';
import { startClocks } from './site/clock';
import { applyTheme } from './theme/theme-sheets';
import { inStep } from './theme/in-step';
import { currentAppearance, onAppearance, setAppearance } from './site/appearance';
const root = document.documentElement;
// The mode button is material's icon button (base.eta): its label goes on the host and,
// until the element is defined, on the inner button that carries it.
const themeToggle = document.querySelector<HTMLElement>('#theme-toggle');
function updateThemeLabel() {
  const label = `Switch site to ${root.dataset.themeMode === 'dark' ? 'light' : 'dark'} mode`;
  themeToggle?.setAttribute('aria-label', label);
  themeToggle?.shadowRoot?.querySelector('button')?.setAttribute('aria-label', label);
}
updateThemeLabel();
// A page that defines material's app bar rebuilds its shadow root: its empty headline stays no heading.
void customElements.whenDefined('m-top-app-bar').then(() => {
  document.querySelector('m-top-app-bar.header')?.shadowRoot?.querySelector('h1')?.setAttribute('role', 'presentation');
});
// One appearance for the whole site (base.eta's head script): the material theme from
// the Themes menu and the mode from the moon. appearance.ts is its only writer; the
// header, like every other place, applies the `md3:appearance` event it dispatches.
themeToggle?.addEventListener('click', () => {
  inStep(() => setAppearance({ mode: currentAppearance().mode === 'dark' ? 'light' : 'dark' }));
});

// The header's Themes control (base.eta): material's icon button, server-rendered and
// styled before any script; its definition and material's menu load on the first
// hover, focus or click (theme-menu.ts), so most pages never fetch them. The header's
// scope takes the site theme like the panel's (theme-sheets.ts).
const pickers = (['color', 'theme'] as const).map(kind => ({ kind, host: document.querySelector<HTMLElement>(`#${kind}-picker`) }));
const pickerHosts = pickers.map(picker => picker.host);
const headerScope = document.querySelector<HTMLElement>('.header__themes');
// Theme and mode sit at the foot of the rail; a phone has no rail, so they stay in the header.
const compactWindow = matchMedia('(width < 600px)');
compactWindow.addEventListener('change', ({ matches }) => {
  // Search leads the rail, or the phone's bar.
  const search = document.querySelector<HTMLElement>('#search-trigger');
  const searchFocused = search?.matches(':focus-within');
  if (search) {
    if (matches) document.querySelector('.header__actions')?.prepend(search);
    else document.querySelector('.site-rail-top')?.append(search);
    if (searchFocused) search.focus();
  }
  if (!headerScope) return;
  for (const menu of headerScope.querySelectorAll<HTMLElement & { hide?(): void }>('m-menu')) menu.hide?.();
  const focused = [...pickerHosts, themeToggle].find(host => host?.matches(':focus-within'));
  document.querySelector(matches ? '.header__actions' : '#site-primary-rail')?.append(headerScope);
  focused?.focus();
});
// The inner button is the focusable control, so it carries the popup semantics: the
// server-rendered one now, and again after the element's definition loads, whose
// upgrade rebuilds the shadow root with a button that only gets aria-label from the
// host (review of #92) — and on every open and close.
const markPopup = () => {
  for (const host of pickerHosts) {
    const button = host?.shadowRoot?.querySelector('button');
    button?.setAttribute('aria-haspopup', 'menu');
    button?.setAttribute('aria-expanded', host?.getAttribute('aria-expanded') === 'true' ? 'true' : 'false');
  }
};
markPopup();
// The upgrade also replaces the focused inner button, so focus fell to <body>: a
// keyboard user who tabbed to Theme pressed Enter on nothing. The header icon button
// that had focus when the definition arrived gets it back.
// The upgrade's removal fires a focusout with focus going nowhere, so the host is only
// forgotten when focus actually lands somewhere else on the page.
let focusedIconHost: HTMLElement | null = null;
document.addEventListener('focusin', event => {
  const host = [...pickerHosts, themeToggle].find(candidate => candidate && candidate.contains(event.target as Node)) ?? null;
  focusedIconHost = host;
});
let loadingMenu: Promise<typeof import('./theme/theme-menu')> | null = null;
const loadMenu = () => (loadingMenu ??= import('./theme/theme-menu').then(module => {
  markPopup();
  const active = document.activeElement;
  if (focusedIconHost && (!active || active === document.body)) focusedIconHost.focus();
  return module;
}));
let menuMade = false;
for (const { kind, host } of pickers) {
  if (!host) continue;
  for (const intent of ['pointerenter', 'focusin'] as const) host?.addEventListener(intent, () => void loadMenu(), { once: true });
  let made = false;
  host?.addEventListener('click', async () => {
    // Once made, the native menu handles subsequent clicks on its own anchor.
    if (made) return;
    const module = await loadMenu();
    const menu = module.themeMenu(kind, choice => setAppearance(choice), open => {
      host.setAttribute('aria-expanded', String(open));
      markPopup();
    });
    if (!menu) return;
    made = true; menuMade = true;
    module.markTheme(currentAppearance().theme);
    menu.show();
  });
}
// The header follows the appearance, whoever changed it (its own buttons, a Styles
// page): the root's theme, the mode button's label, the menu's check, and its scope.
onAppearance(({ theme, mode, contrast }) => {
  root.dataset.siteTheme = theme;
  root.dataset.themeMode = mode;
  // The page itself follows: applyTheme switches <html data-theme> only once
  // the new theme's sheets have loaded, so the palette on screen stays the
  // last usable one while they load (or if they fail).
  void applyTheme(document, theme);
  updateThemeLabel();
  if (menuMade) void loadMenu().then(module => module.markTheme(theme));
  const scopes = [...document.querySelectorAll<HTMLElement>('.site-material')];
  for (const scope of scopes) { scope.dataset.themeMode = mode; scope.dataset.themeContrast = contrast; }
  if (scopes.length) void applyTheme(document, theme, scopes);
});


export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; }
  catch { return false; }
}

// The drawn phones' status bars show the visitor's time (src/client/site/clock.ts).
startClocks();
