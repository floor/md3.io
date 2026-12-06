// Build-time only: material's public generator writes exactly the roles applyScheme exposes.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createSchemeByName, type ThemeVariant } from 'material/theme/variants';
import { applyScheme } from 'material/theme';
import { sheetPalette } from '../src/server/theme-palette';
import { themeChoices, THEME_CONTRASTS, type ThemeContrast } from '../src/shared/theme-choice';
export type Palette = Record<string, string>;
const levels = { standard: 0, medium: 0.5, high: 1 };
export function choicePalette(choice: typeof themeChoices[number], mode: 'light' | 'dark', contrast: ThemeContrast): Palette {
  const values: Palette = {};
  if (choice.color !== 'purple') {
    applyScheme(createSchemeByName(choice.seed, { variant: choice.variant as ThemeVariant, mode, contrast: levels[contrast] }),
      { style: { setProperty: (name: string, value: string) => { values[name.slice('--mtrl-sys-color-'.length)] = value; } } } as unknown as Element);
  } else {
    // Purple is material's own palette, including its hand-tuned Baseline.
    const dir = resolve(import.meta.dir, '../node_modules/material/dist/themes');
    return sheetPalette(readFileSync(resolve(dir, `${choice.theme}.css`), 'utf8'), readFileSync(resolve(dir, `${choice.theme}-contrast.css`), 'utf8'), choice.theme, mode, contrast);
  }
  return values;
}
export function choiceSheet(choice: typeof themeChoices[number]): string {
  if (choice.color === 'purple') throw new Error('Purple uses the unmodified shipped sheets');
  let css = '';
  for (const contrast of THEME_CONTRASTS) for (const mode of ['light', 'dark'] as const) {
    const theme = `[data-theme=${choice.theme}]`, dark = mode === 'dark' ? '[data-theme-mode=dark]' : '';
    const selectors = contrast === 'standard' ? `${theme}${dark}` : `${theme}${dark}[data-theme-contrast=${contrast}],:root[data-theme-contrast=${contrast}] ${theme}${dark}`;
    const vars = Object.entries(choicePalette(choice, mode, contrast)).map(([key, value]) => `--mtrl-sys-color-${key}:${value}`).join(';');
    css += `${selectors}{${vars}}\n`;
  }
  return css;
}
