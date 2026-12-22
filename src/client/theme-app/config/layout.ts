// The theme app's UI as a declarative layout for material-addons' createLayout:
// [factory, 'name', { options }, ...children]. Named parts land on `app.ui.<name>`.
// mtrl's own factories for every control; the scheme card and palette strips are the
// app's (scheme-card.ts, palette-strip.ts).
import createSelect, { type SelectOption } from 'material/components/select';
import { THEME_COLORS, THEME_STYLES, isMoreColor, resolveTheme } from '../../../shared/theme-choice';
import createTextField from 'material/components/text-field';
import createIconButton from 'material/components/icon-button';
import createButtonGroup from 'material/components/button-group';
import { createSchemeCard } from '../scheme-card';
import { createPaletteStrip } from '../palette-strip';
import share from '../../../../icons/share.svg' with { type: 'text' };
import image from '../../../../icons/image.svg' with { type: 'text' };
import download from '../../../../icons/download.svg' with { type: 'text' };
import standard from '../../../../icons/brightness_7.svg' with { type: 'text' };
import medium from '../../../../icons/brightness_6.svg' with { type: 'text' };
import high from '../../../../icons/brightness_5.svg' with { type: 'text' };
import darkMode from '../../../../icons/dark_mode.svg' with { type: 'text' };
import lightMode from '../../../../icons/light_mode.svg' with { type: 'text' };
/** The mode button shows where a click goes, as the rail's: the moon in light mode, the sun in dark. */
export const MODE_ICONS = { light: darkMode, dark: lightMode } as const;
export const modeLabel = (mode: 'light' | 'dark') => `Switch to ${mode === 'dark' ? 'light' : 'dark'} mode`;
import { CONTRASTS, VARIANTS } from '../features/withVariant';

/** The variant select's options: "Original" is a hand-made theme's own colours, hidden for the others. */
// The rail's names (the owner, 2026-12-22): Color and Style, and its styles' names (Tonal Spot is Baseline).
export const VARIANT_OPTIONS = [{ id: 'original', text: 'Original' }, ...VARIANTS.map(([id, text]) => ({ id, text: THEME_STYLES.find(style => style.variant === id || style.id === id)?.label ?? text }))];
const CONTRAST_ICONS = [standard, medium, high];

/** The bar's tooltips, by part (set up by withSetup). */
export const TOOLTIPS: Record<string, string> = {
  image: 'Make a theme from an image. It stays in your browser: nothing is uploaded.',
  download: 'Download this theme: CSS or JSON',
  share: 'Copy a link to this theme',
};
export const PALETTES = [['primary', 'Primary'], ['secondary', 'Secondary'], ['tertiary', 'Tertiary'], ['neutral', 'Neutral'], ['neutralVariant', 'Neutral Variant'], ['error', 'Error']] as const;

export interface LayoutData { themes: { name: string; label: string }[]; roles: string[]; selected: string }

// The Theme select's menu is the rail's Color menu (the owner, 2026-12-22; server.ts colorMenu,
// src/client/theme/theme-menu.ts): each theme's seed as a swatch, a check inside the chosen one,
// the six colours, a divider, then the others. The rail keeps those under a More colors submenu;
// material's select finds a value among its top-level options only, so they stay flat here.
type ThemeOption = SelectOption & { data: { seed: string } };
/** A seed as a swatch, checked when it is the chosen theme's. */
export const swatch = (seed: string, checked = false) => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="${seed}"/>${checked ? '<path d="m7 12 3 3 7-7" fill="none" stroke="white" stroke-width="2"/>' : ''}</svg>`;
export const themeOption = (id: string, text: string, seed: string, selected: string): ThemeOption => ({ id, text, icon: swatch(seed, id === selected), data: { seed } });
/** material's select draws `{ type: 'divider' }` between options (processMenuItems); SelectOption does not type it. */
export const DIVIDER = { type: 'divider' } as unknown as SelectOption;
/** The listed themes, the six colours first and the others after a divider. */
export const themeOptions = (themes: { name: string; label: string }[], selected: string): SelectOption[] => {
  const option = (theme: { name: string; label: string }) => {
    const color = THEME_COLORS.find(c => c.id === resolveTheme(theme.name).color);
    return { theme, more: !!color && isMoreColor(color), seed: color?.seed ?? '#6750a4' };
  };
  const all = themes.map(option);
  const [main, more] = [all.filter(o => !o.more), all.filter(o => o.more)];
  const toOption = ({ theme, seed }: typeof all[number]) => themeOption(theme.name, theme.label, seed, selected);
  return more.length ? [...main.map(toOption), DIVIDER, ...more.map(toOption)] : main.map(toOption);
};
/** The same options with the check moved to `selected`. */
export const markTheme = (options: SelectOption[], selected: string): SelectOption[] => options.map(option =>
  'data' in option && (option.data as { seed?: string } | undefined)?.seed ? { ...option, icon: swatch((option.data as { seed: string }).seed, option.id === selected) } : option);

export const layout = ({ themes, roles, selected }: LayoutData): unknown[] => [
  // The scheme's three axes: the color (its seed), the style and the contrast. Dense
  // fields and menus, material's `dense` as in the rail (the owner, 2026-12-22).
  ['controls', { class: 'theme-app__controls' },
    [createSelect, 'theme', { variant: 'outlined', density: 'compact', menu: { dense: true }, label: 'Color', value: selected, selectedIndicator: 'none', options: themeOptions(themes, selected) }],
    [createSelect, 'variant', { variant: 'outlined', density: 'compact', menu: { dense: true }, selectedIndicator: 'none', label: 'Style', value: 'tonal-spot', options: VARIANT_OPTIONS, supportingText: ' ' }],
    [createButtonGroup, 'contrast', {
      kind: 'connected', selection: 'single', required: true, size: 's', variant: 'outlined', ariaLabel: 'Contrast',
      buttons: CONTRASTS.map(([value, , label], i) => ({ value: String(value), icon: CONTRAST_ICONS[i], ariaLabel: label, selected: value === 0 })),
    }],
    // The downloaded file's name: `custom` until typed; a built-in theme's name is refused.
    // The blank supporting text keeps the row element; its height is reserved in
    // styles/theme-app.css — a whitespace-only helper draws no line box (the variant
    // select needs no such rule: its row always holds the seed line).
    [createTextField, 'name', { variant: 'outlined', density: 'compact', label: 'Theme name', value: 'custom', supportingText: ' ' }],
    // Light or dark, beside the scheme's axes (the owner, 2026-12-22): the site's mode, as the rail's button sets it.
    [createIconButton, 'mode', { icon: MODE_ICONS.light, ariaLabel: modeLabel('light'), variant: 'standard' }],
    // The actions close the row of controls (the owner, 2026-12-22: no app bar, the page's header names it).
    ['actions', { class: 'theme-app__actions' },
      [createIconButton, 'image', { icon: image, ariaLabel: 'Make a theme from an image (it stays in your browser)', variant: 'standard' }],
      [createIconButton, 'download', { icon: download, ariaLabel: 'Download this theme', variant: 'standard' }],
      [createIconButton, 'share', { icon: share, ariaLabel: 'Copy a link to this theme', variant: 'standard' }],
      ['file', { tag: 'input', class: 'theme-app__file', attributes: { type: 'file', accept: 'image/*', hidden: '', 'aria-hidden': 'true', tabindex: '-1' } }],
    ],
  ],
  ['content', { tag: 'div', class: 'theme-app__content' },
    [createSchemeCard, 'scheme', { roles }],
    ['palettes', { tag: 'section', class: 'theme-app__palettes' },
      [{ tag: 'h2', class: 'theme-app__heading', text: 'Tonal palettes' }],
      ['paletteNote', { tag: 'p', class: 'theme-app__note' }],
      ['paletteList', { class: 'theme-app__palette-list' },
        ...PALETTES.map(([key, label]) => [createPaletteStrip, `palette-${key}`, { key, label }]),
      ],
    ],
  ],
];
