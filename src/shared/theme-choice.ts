// The site's color/style choices. Retired color themes remain URL/storage aliases.
export const THEME_COLORS = [
  { id: 'purple', label: 'Purple', seed: '#6750a4' },
  { id: 'blue', label: 'Blue', seed: '#0061a4' },
  { id: 'teal', label: 'Teal', seed: '#006a6a' },
  { id: 'green', label: 'Green', seed: '#386a20' },
  { id: 'orange', label: 'Orange', seed: '#9c4400' },
  { id: 'pink', label: 'Pink', seed: '#b42579' },
  // Under More colors in the Color menu (the owner, 2026-12-03, twice): tone 40, hues between the six above, in hue order.
  { id: 'crimson', label: 'Crimson', seed: '#af2850', more: true },
  { id: 'red', label: 'Red', seed: '#af2e27', more: true },
  { id: 'amber', label: 'Amber', seed: '#875200', more: true },
  { id: 'gold', label: 'Gold', seed: '#755b00', more: true },
  { id: 'lime', label: 'Lime', seed: '#566500', more: true },
  { id: 'emerald', label: 'Emerald', seed: '#006d42', more: true },
  { id: 'turquoise', label: 'Turquoise', seed: '#006b59', more: true },
  { id: 'cyan', label: 'Cyan', seed: '#00677c', more: true },
  { id: 'sky', label: 'Sky', seed: '#00658c', more: true },
  { id: 'indigo', label: 'Indigo', seed: '#1d50dd', more: true },
  { id: 'violet', label: 'Violet', seed: '#8235c3', more: true },
  { id: 'magenta', label: 'Magenta', seed: '#932ead', more: true },
] as const;
export const isMoreColor = (color: typeof THEME_COLORS[number]): boolean => 'more' in color;
export const THEME_STYLES = [
  { id: 'baseline', label: 'Baseline', variant: 'tonal-spot' },
  { id: 'neutral', label: 'Neutral', variant: 'neutral' },
  { id: 'vibrant', label: 'Vibrant', variant: 'vibrant' },
  { id: 'expressive', label: 'Expressive', variant: 'expressive' },
  { id: 'fidelity', label: 'Fidelity', variant: 'fidelity' },
  { id: 'content', label: 'Content', variant: 'content' },
  { id: 'monochrome', label: 'Monochrome', variant: 'monochrome' },
  { id: 'rainbow', label: 'Rainbow', variant: null },
  { id: 'fruit-salad', label: 'Fruit salad', variant: null },
] as const;
export const THEME_CONTRASTS = ['standard', 'medium', 'high'] as const;
export type ThemeContrast = typeof THEME_CONTRASTS[number];
// Nearest HCT hue of the old source seed (light primary for hand-set themes).
export const LEGACY_THEME_COLORS: Record<string, string> = {
  ocean: 'blue', forest: 'green', spring: 'green', sunset: 'orange', autumn: 'orange',
  desert: 'orange', summer: 'blue', brownbeige: 'orange', sageivory: 'green', tealcaramel: 'teal', highcontrast: 'purple',
};
export const THEME_CONFIG = { colors: THEME_COLORS, styles: THEME_STYLES, legacy: LEGACY_THEME_COLORS };
export interface ThemeChoice { theme: string; color: string; style: string; contrast: ThemeContrast }
export const normalizeContrast = (raw: unknown): ThemeContrast => raw === 'medium' || raw === 'high' ? raw : 'standard';
/** Self-contained with the config: the same resolver runs in the parser's head script. */
export function resolveTheme(raw: unknown, config = THEME_CONFIG): ThemeChoice {
  const input: Record<string, unknown> = typeof raw === 'string' ? { theme: raw } : raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  let color = config.colors.find(c => c.id === input.color)?.id ?? 'purple';
  let style: string = config.styles.find(s => s.id === input.style)?.id ?? 'baseline';
  let contrast = normalizeContrast(input.contrast);
  if (!input.color && !input.style && typeof input.theme === 'string') {
    const name = input.theme;
    if (config.styles.some(s => s.id === name)) style = name;
    else {
      const found = config.colors.find(c => name.startsWith(c.id + '-'));
      if (found && config.styles.some(s => s.id === name.slice(found.id.length + 1))) {
        color = found.id; style = name.slice(found.id.length + 1);
      } else if (Object.hasOwn(config.legacy, name)) color = config.legacy[name] as typeof color;
    }
    if (name === 'highcontrast') contrast = 'high';
  }
  const askedStyle = config.styles.find(s => s.id === input.variant || s.variant !== null && s.variant === input.variant);
  if (askedStyle) style = askedStyle.id;
  if (color !== 'purple' && (style === 'rainbow' || style === 'fruit-salad')) style = 'baseline';
  return { color, style, contrast, theme: color === 'purple' ? style : `${color}-${style}` };
}
/** The Styles editor's scheme controls and the header use the same choice. */
export function choiceFromScheme(theme: string, variant: string, contrast: number): ThemeChoice {
  return resolveTheme({ color: resolveTheme(theme).color, style: variant === 'tonal-spot' || variant === 'original' ? 'baseline' : variant,
    contrast: contrast === 1 ? 'high' : contrast === 0.5 ? 'medium' : 'standard' });
}
export const themeChoices = THEME_COLORS.flatMap(color => THEME_STYLES
  .filter(style => color.id === 'purple' || style.variant !== null)
  .map(style => ({ ...resolveTheme({ color: color.id, style: style.id }), seed: color.seed, variant: style.variant,
    label: `${color.label} · ${style.label}` })));
export const themeNames = themeChoices.map(choice => choice.theme);
export const themeLabel = (name: string): string => themeChoices.find(c => c.theme === resolveTheme(name).theme)?.label ?? 'Purple · Baseline';
/** A browser-only initializer, embedded before render-blocking theme links, including in frames. */
export function initializeTheme(): void {
  const root = document.documentElement;
  let saved: Record<string, unknown> = {};
  let chosenMode: string | null = null;
  // The mode first: an appearance that cannot be read does not lose it.
  try { chosenMode = localStorage.getItem('md3-site-mode'); saved = JSON.parse(localStorage.getItem('md3-preview-appearance') || '{}') || {}; } catch { /* Storage is optional. */ }
  const params = new URLSearchParams(location.search);
  const linked = params.get('theme');
  let input: unknown = saved;
  if (linked) {
    const known = resolveTheme(linked).theme === linked || Object.hasOwn(THEME_CONFIG.legacy, linked);
    if (known) input = { theme: linked, variant: location.pathname === '/styles/themes/' ? params.get('variant') : null, contrast: params.get('contrast') ?? saved.contrast };
    else if (linked.length <= 4096) try {
      const state = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(linked.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
      if (state.v === 1) { input = { theme: state.base, contrast: state.contrast }; if (state.mode === 'light' || state.mode === 'dark') chosenMode = state.mode; }
    } catch { /* Unknown links do not replace a saved choice. */ }
  }
  // A reader who chose nothing has Purple, Baseline, Standard (the owner, 2026-12-02); it is not saved until they choose.
  const choice = resolveTheme(input);
  const askedMode = params.get('mode');
  const mode = askedMode === 'light' || askedMode === 'dark' ? askedMode : chosenMode === 'light' || chosenMode === 'dark' ? chosenMode : saved.mode === 'light' || saved.mode === 'dark' ? saved.mode : matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  root.dataset.siteTheme = root.dataset.theme = choice.theme;
  root.dataset.themeColor = choice.color; root.dataset.themeStyle = choice.style; root.dataset.themeContrast = choice.contrast;
  root.dataset.themeMode = root.dataset.previewMode = mode;
  root.style.colorScheme = mode;
  try {
    if (Object.keys(saved).length || input !== saved) localStorage.setItem('md3-preview-appearance', JSON.stringify({ ...saved, ...choice, mode }));
    if (chosenMode === 'light' || chosenMode === 'dark' || askedMode === 'light' || askedMode === 'dark') localStorage.setItem('md3-site-mode', mode);
  } catch { /* Works without storage too. */ }
}
/** The page's direction, chosen in the Style and contrast menu: left to right unless the visitor chose right to left. */
export const DIRECTION_KEY = 'md3-direction';
const directionBoot = `(() => { let d; try { d = localStorage.getItem('${DIRECTION_KEY}'); } catch {} if (d === 'rtl') document.documentElement.dir = 'rtl'; })();`;
export const themeBootScript = () => `(() => { const THEME_CONFIG = ${JSON.stringify(THEME_CONFIG)}; const normalizeContrast = ${normalizeContrast.toString()}; const resolveTheme = ${resolveTheme.toString()}; (${initializeTheme.toString()})(); })();${directionBoot}`;
