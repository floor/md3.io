// The only writer of the site's saved appearance and its change event.
import { resolveTheme, type ThemeContrast } from '../../shared/theme-choice';
const root = document.documentElement;
export const APPEARANCE_KEY = 'md3-preview-appearance';
export const MODE_KEY = 'md3-site-mode';
export type Mode = 'light' | 'dark';
export interface Appearance { theme: string; color: string; style: string; contrast: ThemeContrast; mode: Mode }
export function currentAppearance(): Appearance {
  return { ...resolveTheme({ theme: root.dataset.siteTheme, contrast: root.dataset.themeContrast }), mode: root.dataset.themeMode === 'dark' ? 'dark' : 'light' };
}
export function setAppearance(next: Partial<Appearance>): void {
  const current = currentAppearance();
  const choice = next.theme !== undefined ? resolveTheme({ theme: next.theme, contrast: next.contrast ?? current.contrast })
    : resolveTheme({ color: next.color ?? current.color, style: next.style ?? current.style, contrast: next.contrast ?? current.contrast });
  const mode: Mode = (next.mode ?? current.mode) === 'dark' ? 'dark' : 'light';
  root.dataset.siteTheme = choice.theme;
  root.dataset.themeColor = choice.color; root.dataset.themeStyle = choice.style; root.dataset.themeContrast = choice.contrast;
  root.dataset.themeMode = root.dataset.previewMode = mode;
  root.style.colorScheme = mode;
  try {
    const saved = JSON.parse(localStorage.getItem(APPEARANCE_KEY) || '{}') || {};
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify({ ...saved, ...choice, mode }));
    localStorage.setItem(MODE_KEY, mode);
  } catch { /* The choice works without storage too. */ }
  window.dispatchEvent(new CustomEvent<Appearance>('md3:appearance', { detail: { ...choice, mode } }));
}
export function onAppearance(listener: (appearance: Appearance) => void): () => void {
  const handler = (event: Event) => listener((event as CustomEvent<Appearance>).detail);
  window.addEventListener('md3:appearance', handler);
  return () => window.removeEventListener('md3:appearance', handler);
}
