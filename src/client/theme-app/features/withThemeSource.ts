// The built-in themes, as the server read them from mtrl's CSS (#themes-data), the
// Styles store (theme-store.ts) the app reads and writes its theme through, so the Color
// page, the playground and other tabs agree, and the site's own light or dark mode,
// which the app follows. Both land in `app.state`.
import { themeStore } from '../../theme/theme-store';
import type { App } from '../core/foundation';
import { THEME_COLORS, resolveTheme, choiceFromScheme } from '../../../shared/theme-choice';

/** mtrl's variant themes (baseline's seed through another variant): a variant here, not a theme. */
export const isVariantTheme = (name: string) => resolveTheme(name).style !== 'baseline';

export interface ThemeData {
  name: string;
  label: string;
  /** Colours in `roles` order, per mode. */
  light: string[];
  dark: string[];
  /** How mtrl generates it ("seed #6750a4, Tonal Spot"), "unknown" when unavailable, or null for a hand-set theme. */
  origin: string | null;
  palettes: Record<string, string[]> | null;
  /** What mtrl generates it from, or null when provenance is unavailable. */
  spec: { seed: string; variant: string; contrast: number; secondary?: string } | null;
  /** A theme made from an image: its seed, which the address carries. */
  seed?: string;
  /** A hand-made or unknown-origin theme's seed for generated variants: its light primary. */
  handSeed?: string | null;
}

export const withThemeSource = (config: { themes: ThemeData[] }) => (app: App) => {
  const byName = new Map(config.themes.map(theme => [theme.name, theme]));
  const fallback = config.themes[0]!;
  return {
    ...app,
    source: {
      themes: config.themes,
      /** The themes the select lists: not the variant themes. */
      listed: config.themes.filter(theme => !isVariantTheme(theme.name)).map(theme => ({ ...theme, label: THEME_COLORS.find(c => c.id === resolveTheme(theme.name).color)?.label ?? theme.label })),
      get: (name: string): ThemeData => byName.get(name) ?? fallback,
      has: (name: string) => byName.has(name),
      persistScheme: (variant: string, contrast: number) => {
        const name = app.state.get('theme') as string;
        if (byName.get(name)?.seed) return;
        const choice = choiceFromScheme(name, variant, contrast);
        themeStore.set({ base: choice.theme, contrast: choice.contrast });
      },
      current: (): ThemeData => byName.get(app.state.get('theme') as string) ?? fallback,
      /** A built-in theme goes through the store; one made here only into the state. */
      select: (name: string) => {
        if (!byName.has(name)) return;
        const old = byName.get(app.state.get('theme') as string) ?? fallback;
        const variant = (app.state.get('variant') as string | null) ?? old.spec?.variant ?? 'tonal-spot';
        const contrast = (app.state.get('contrast') as number | null) ?? old.spec?.contrast ?? 0;
        app.state.set('theme', name);
        if (!byName.get(name)!.seed) {
          const choice = choiceFromScheme(name, variant, contrast);
          themeStore.set({ base: choice.theme, contrast: choice.contrast });
        }
      },
      /** Adds (or replaces) a theme made here, and shows it. */
      add: (theme: ThemeData) => {
        byName.set(theme.name, theme);
        if (app.state.get('theme') === theme.name) app.state.touch('theme');
        else app.state.set('theme', theme.name);
      },
      /** Follows the store and the site's mode into app.state; returns the disconnect. */
      connect: () => {
        // Only a change of the store's base theme (here, or in another tab) is followed:
        // a theme made from an image stays until another one is chosen.
        let previous: string | undefined;
        const unsubscribe = themeStore.subscribe(state => {
          const key = `${state.base}:${state.contrast ?? 'standard'}`;
          if (key === previous) return;
          previous = key;
          const choice = resolveTheme({ theme: state.base, contrast: state.contrast });
          const source = resolveTheme({ color: choice.color, style: 'baseline' }).theme;
          app.state.set('variant', choice.style === 'baseline' ? null : choice.style);
          app.state.set('contrast', choice.contrast === 'high' ? 1 : choice.contrast === 'medium' ? 0.5 : null);
          app.state.set('theme', byName.has(source) ? source : fallback.name);
        });
        // The site's mode: html[data-theme-mode], set by its header toggle, or by the
        // system preference while the site has no choice of its own (md3-site-mode).
        const root = document.documentElement;
        const system = matchMedia('(prefers-color-scheme: dark)');
        const chosen = () => { try { return localStorage.getItem('md3-site-mode'); } catch { return null; } };
        const follow = () => app.state.set('mode', root.dataset.themeMode === 'light' ? 'light' : 'dark');
        const onSystem = () => { if (!chosen()) app.state.set('mode', system.matches ? 'dark' : 'light'); };
        const observer = new MutationObserver(follow);
        observer.observe(root, { attributes: true, attributeFilter: ['data-theme-mode'] });
        system.addEventListener('change', onSystem);
        follow();
        return () => { unsubscribe(); observer.disconnect(); system.removeEventListener('change', onSystem); };
      },
    },
  };
};
