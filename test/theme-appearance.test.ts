import { describe, expect, test } from 'bun:test';
import { serialize, type ThemeState } from '../src/shared/theme-state';

const root: { dataset: Record<string, string>; style: Record<string, string> } = { dataset: {}, style: {} };
const storage = new Map<string, string>();
const themeBaseEl = { textContent: JSON.stringify({ themes: ['baseline', 'blue-baseline'], shape: {} }) };
let href = 'http://localhost/styles/themes/?theme=blue-baseline';
const listeners = new Map<string, Set<(event: Event) => void>>();
const on = (type: string, fn: (event: Event) => void) => {
  const set = listeners.get(type) ?? new Set();
  set.add(fn);
  listeners.set(type, set);
};
const documentFake = {
  documentElement: root,
  readyState: 'complete',
  querySelector: (selector: string) => selector === '#theme-base' ? themeBaseEl : null,
  addEventListener: on,
};
const windowFake = {
  document: documentFake,
  localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) },
  addEventListener: on,
  dispatchEvent: (event: Event) => { for (const fn of listeners.get(event.type) ?? []) fn(event); return true; },
  location: { get href() { return href; } },
  history: { state: null, replaceState(_state: unknown, _title: string, url?: string) { if (url) href = new URL(url, href).href; } },
};
Object.assign(globalThis, { document: documentFake, window: windowFake, localStorage: windowFake.localStorage, location: windowFake.location, history: windowFake.history, addEventListener: on });

const { enterThemePage, themeStore } = await import('../src/client/theme/theme-store');
const { setAppearance } = await import('../src/client/site/appearance');

const visit = (url: string) => { href = url; };
const savedTheme = (state: ThemeState) => storage.set('md3-styles-theme', serialize(state));

describe('a named theme link', () => {
  test('keeps the visitor’s mode and contrast when the link does not name them', () => {
    root.dataset.siteTheme = 'blue-baseline';
    root.dataset.themeMode = 'dark';
    root.dataset.themeContrast = 'high';
    storage.clear();
    storage.set('md3-site-mode', 'dark');
    storage.set('md3-preview-appearance', JSON.stringify({ theme: 'blue-baseline', contrast: 'high', mode: 'dark' }));
    visit('http://localhost/styles/themes/?theme=blue-baseline');
    enterThemePage();
    expect(themeStore.get()).toMatchObject({ base: 'blue-baseline', mode: 'dark', contrast: 'high' });
    expect(root.dataset.themeMode).toBe('dark');
    expect(root.dataset.themeContrast).toBe('high');
    expect(storage.get('md3-site-mode')).toBe('dark');
    expect(JSON.parse(storage.get('md3-preview-appearance')!).contrast).toBe('high');
  });

  test('a link that names mode or contrast replaces the saved ones', () => {
    root.dataset.themeMode = 'dark';
    root.dataset.themeContrast = 'high';
    savedTheme({ v: 1, base: 'baseline', mode: 'dark', contrast: 'high' });
    visit('http://localhost/styles/themes/?theme=ocean&mode=light&contrast=medium');
    enterThemePage();
    expect(themeStore.get()).toMatchObject({ base: 'blue-baseline', mode: 'light', contrast: 'medium' });
    expect(root.dataset.themeMode).toBe('light');
    expect(root.dataset.themeContrast).toBe('medium');
  });
});

describe('color-scheme', () => {
  test('follows the mode, including the inline value a navigation keeps', () => {
    root.dataset.siteTheme = 'baseline';
    root.dataset.themeMode = 'light';
    root.dataset.themeContrast = 'standard';
    root.style.colorScheme = 'light';
    setAppearance({ mode: 'dark' });
    expect(root.dataset.themeMode).toBe('dark');
    expect(root.style.colorScheme).toBe('dark');
    setAppearance({ mode: 'light' });
    expect(root.style.colorScheme).toBe('light');
  });
});
