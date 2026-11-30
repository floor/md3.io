// Build-time only: material's public generator writes exactly the roles applyScheme exposes.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createSchemeByName, type ThemeVariant } from 'material/theme/variants';
import { applyScheme } from 'material/theme';
import { parseCss } from '../src/server/css-tokens';
import { themeChoices, THEME_CONTRASTS, type ThemeContrast } from '../src/shared/theme-choice';
export type Palette = Record<string, string>;
const levels = { standard: 0, medium: 0.5, high: 1 };
export function choicePalette(choice: typeof themeChoices[number], mode: 'light' | 'dark', contrast: ThemeContrast): Palette {
  const values: Palette = {};
  if (choice.variant) {
    applyScheme(createSchemeByName(choice.seed, { variant: choice.variant as ThemeVariant, mode, contrast: levels[contrast] }),
      { style: { setProperty: (name: string, value: string) => { values[name.slice('--mtrl-sys-color-'.length)] = value; } } } as unknown as Element);
  } else {
    // Rainbow/Fruit salad have no public runtime factory; use material's supplied sheets.
    const dir = resolve(import.meta.dir, '../node_modules/material/dist/themes');
    const sheets = [readFileSync(resolve(dir, `${choice.theme}.css`), 'utf8'), ...(contrast === 'standard' ? [] : [readFileSync(resolve(dir, `${choice.theme}-contrast.css`), 'utf8')])];
    for (const css of sheets) for (const block of parseCss(css)) {
      const selector = block.path.at(-1)!;
      if (!selector.includes(`[data-theme=${choice.theme}]`) || selector.includes('data-theme-mode=dark') !== (mode === 'dark')) continue;
      const level = selector.match(/data-theme-contrast=([a-z]+)/)?.[1];
      if (level && level !== contrast) continue;
      for (const [key, value] of block.declarations) if (key.startsWith('--mtrl-sys-color-') && !key.endsWith('-rgb')) values[key.slice(17)] = value;
    }
  }
  return values;
}
export function choiceSheet(choice: typeof themeChoices[number]): string {
  let css = '';
  for (const contrast of THEME_CONTRASTS) for (const mode of ['light', 'dark'] as const) {
    const theme = `[data-theme=${choice.theme}]`, dark = mode === 'dark' ? '[data-theme-mode=dark]' : '';
    const selectors = contrast === 'standard' ? `${theme}${dark}` : `${theme}${dark}[data-theme-contrast=${contrast}],:root[data-theme-contrast=${contrast}] ${theme}${dark}`;
    const vars = Object.entries(choicePalette(choice, mode, contrast)).map(([key, value]) => `--mtrl-sys-color-${key}:${value}`).join(';');
    css += `${selectors}{${vars}}\n`;
  }
  return css;
}
