import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { baseline } from '../src/server/tokens';
import { AA_TEXT, contrastRatio, parseHex } from '../src/shared/color';

const root = resolve(import.meta.dir, '..');

const syntaxCss = readFileSync(resolve(root, 'styles/syntax.css'), 'utf8');
const themesDir = resolve(root, 'node_modules/material/dist/themes');

/** Blend a #rrggbbaa colour onto an opaque #rrggbb background. */
function compositeHex(fg: string, bg: string): string {
  const clean = fg.trim();
  if (clean.length !== 9) return clean;
  const f = parseHex(clean)!;
  const b = parseHex(bg)!;
  const a = parseInt(clean.slice(7, 9), 16) / 255;
  const ch = (fc: number, bc: number) => Math.round(fc * a + bc * (1 - a)).toString(16).padStart(2, '0');
  return `#${ch(f[0], b[0])}${ch(f[1], b[1])}${ch(f[2], b[2])}`;
}

/** Extract every (selector, colour) rule from styles/syntax.css, split into light and dark rules. */
function extractSyntaxColors(css: string) {
  const light: { selector: string; color: string }[] = [];
  const dark: { selector: string; color: string }[] = [];
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of stripped.matchAll(/([^{}]+)\{([^{}]+)\}/g)) {
    const selector = match[1]!.replace(/\s+/g, ' ').trim();
    const colorMatch = /(?:^|;)\s*color:\s*(#[0-9a-fA-F]{3,8})\b/.exec(match[2]!);
    if (!colorMatch) continue;
    const entry = { selector, color: colorMatch[1]!.toLowerCase() };
    if (selector.includes('[data-theme-mode="light"]')) light.push(entry);
    else dark.push(entry);
  }
  return { light, dark };
}

/** Collect every unique light and dark surface-container from baseline and all packaged Material themes. */
function allSurfaceContainers() {
  const light = new Map<string, string>([
    ['#ffffff', 'white'],
    [baseline.light.get('surface-container')!.toLowerCase(), 'baseline-light'],
  ]);
  const dark = new Map<string, string>([
    [baseline.dark.get('surface-container')!.toLowerCase(), 'baseline-dark'],
  ]);
  for (const file of readdirSync(themesDir).filter(name => name.endsWith('.css'))) {
    const css = readFileSync(resolve(themesDir, file), 'utf8');
    for (const m of css.matchAll(/--mtrl-sys-color-surface-container:\s*(#[0-9a-fA-F]{6})/g)) {
      const hex = m[1]!.toLowerCase();
      const r = parseInt(hex.slice(1, 3), 16);
      if (r > 180) {
        if (!light.has(hex)) light.set(hex, file.replace('.css', ''));
      } else if (!dark.has(hex)) {
        dark.set(hex, file.replace('.css', ''));
      }
    }
  }
  return { light: [...light.entries()], dark: [...dark.entries()] };
}

describe('styles/syntax.css WCAG AA contrast', () => {
  const { light, dark } = extractSyntaxColors(syntaxCss);
  const surfaces = allSurfaceContainers();

  test('every light-mode syntax token reaches >= 4.5:1 on white and every theme light surface-container', () => {
    expect(light.length).toBeGreaterThan(10);
    const failures: string[] = [];
    for (const { selector, color } of light) {
      for (const [bg, label] of surfaces.light) {
        const ratio = contrastRatio(compositeHex(color, bg), bg)!;
        if (ratio < AA_TEXT) {
          failures.push(`${selector} (${color}) on ${label} (${bg}): ${ratio.toFixed(2)}:1 < ${AA_TEXT}:1`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  test('every dark-mode syntax token reaches >= 4.5:1 on every theme dark surface-container', () => {
    expect(dark.length).toBeGreaterThan(10);
    const failures: string[] = [];
    for (const { selector, color } of dark) {
      for (const [bg, label] of surfaces.dark) {
        const ratio = contrastRatio(compositeHex(color, bg), bg)!;
        if (ratio < AA_TEXT) {
          failures.push(`${selector} (${color}) on ${label} (${bg}): ${ratio.toFixed(2)}:1 < ${AA_TEXT}:1`);
        }
      }
    }
    expect(failures).toEqual([]);
  });
});
