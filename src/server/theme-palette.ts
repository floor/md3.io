import { parseCss } from './css-tokens';
/** The explicit data-theme/data-theme-mode/contrast selectors in material's shipped sheets.
 * Media fallbacks do not apply: the chooser always supplies the three attributes. */
export function sheetPalette(main: string, contrasts: string, theme: string, mode: 'light' | 'dark', contrast: string, ownDarkOnly = false): Record<string, string> {
  const values: Record<string, string> = {};
  for (const css of [main, ...(contrast === 'standard' ? [] : [contrasts])]) for (const block of parseCss(css)) {
    if (block.path.some(part => part.startsWith('@media'))) continue;
    const selector = block.path.at(-1)!;
    if (!selector.includes(`[data-theme=${theme}]`)) continue;
    if (ownDarkOnly && (selector.includes(':not([data-theme-mode=dark])') || !selector.includes('[data-theme-mode=dark]'))) continue;
    const levels = [...selector.matchAll(/data-theme-contrast=([a-z]+)/g)].map(m => m[1]);
    if (levels.length && !levels.includes(contrast)) continue;
    if (selector.includes(':not([data-theme-contrast])')) continue;
    if (selector.includes(':not([data-theme-mode=dark])')) { if (mode === 'dark') continue; }
    else if (selector.includes('[data-theme-mode=dark]') && mode !== 'dark') continue;
    for (const [key, value] of block.declarations) if (key.startsWith('--mtrl-sys-color-') && !key.endsWith('-rgb')) {
      const color = /^#[\da-f]{3}$/i.test(value) ? '#' + [...value.slice(1)].map(c => c+c).join('') : value;
      values[key.slice('--mtrl-sys-color-'.length)] = color.toLowerCase();
    }
  }
  return values;
}
