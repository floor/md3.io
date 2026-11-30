import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'bun:test';
import { themeChoices, themeNames, resolveTheme, LEGACY_THEME_COLORS, THEME_STYLES, THEME_CONTRASTS, themeBootScript, choiceFromScheme } from '../src/shared/theme-choice';
import { choicePalette, choiceSheet } from '../scripts/theme-chooser-sheets';
import { contrastRatio } from '../src/shared/color';
import { normalize, serialize } from '../src/shared/theme-state';
import { codeWithTheme } from '../src/shared/theme-code';
import { componentCode, normalizeComponentState, elementConfig } from '../src/shared/components';
import { elementMeta } from '../src/server/elements-meta';
import { frameworkCode } from '../src/shared/frameworks';

describe('color, style and contrast', () => {
  test('purple uses shipped sheets byte for byte, including each contrast sheet', () => {
    for (const style of THEME_STYLES) for (const suffix of ['', '-contrast']) {
      const file = `${style.id}${suffix}.css`;
      expect(readFileSync(`dist/material/themes/${file}`, 'utf8'), file).toBe(readFileSync(`node_modules/material/dist/themes/${file}`, 'utf8'));
    }
  });
  test('44 supported choices, purple-only special styles, no retired menu names', () => {
    expect(themeNames).toHaveLength(44);
    expect(new Set(themeNames).size).toBe(44);
    for (const choice of themeChoices) expect(resolveTheme(choice.theme)).toEqual(resolveTheme(choice));
    for (const color of ['blue', 'teal', 'green', 'orange', 'pink']) for (const style of ['rainbow', 'fruit-salad']) {
      expect(themeNames).not.toContain(`${color}-${style}`);
      expect(resolveTheme({ color, style }).theme).toBe(`${color}-baseline`);
    }
    for (const old of Object.keys(LEGACY_THEME_COLORS)) expect(themeNames).not.toContain(old);
  });
  test('all twenty saved names and links migrate in the parser, including share state', () => {
    const old = [...THEME_STYLES.map(s => s.id), ...Object.keys(LEGACY_THEME_COLORS)];
    expect(old).toHaveLength(20);
    for (const name of old) for (const link of [false, true]) {
      const attrs: Record<string, string> = {};
      const values = new Map([['md3-preview-appearance', JSON.stringify({ theme: link ? 'pink-baseline' : name, mode: 'dark' })], ['md3-site-mode', 'dark']]);
      const choice = resolveTheme(name);
      const storage = { getItem: (key: string) => values.get(key), setItem: (key: string, value: string) => values.set(key, value) };
      new Function('document', 'localStorage', 'location', 'matchMedia', themeBootScript())({ documentElement: { dataset: attrs, style: {} } }, storage, { search: link ? `?theme=${name}` : '' }, () => ({ matches: true }));
      expect(attrs.theme).toBe(choice.theme);
      expect(attrs.themeContrast).toBe(choice.contrast);
      expect(attrs.themeMode).toBe('dark');
      expect(JSON.parse(values.get('md3-preview-appearance')!).theme).toBe(choice.theme);
      expect(normalize({ base: name }, { themes: themeNames, shape: {} }).base).toBe(choice.theme);
    }
    const attrs: Record<string, string> = {};
    new Function('document', 'localStorage', 'location', 'matchMedia', themeBootScript())({ documentElement: { dataset: attrs, style: {} } }, { getItem: () => null, setItem() {} }, { search: '?theme=' + serialize({ v: 1, base: 'teal-vibrant', mode: 'light', contrast: 'high' }) }, () => ({ matches: false }));
    expect(attrs).toMatchObject({ theme: 'teal-vibrant', themeMode: 'light', themeContrast: 'high' });
  });
  test('scheme controls preserve contrast when a source changes, and style links resolve before paint', () => {
    expect(choiceFromScheme('blue-baseline', 'tonal-spot', 0)).toEqual(resolveTheme('blue-baseline'));
    expect(choiceFromScheme('blue-baseline', 'vibrant', 1)).toEqual(resolveTheme({ theme: 'blue-vibrant', contrast: 'high' }));
    expect(resolveTheme({ theme: 'orange-baseline', variant: 'vibrant', contrast: 'high' })).toEqual(resolveTheme({ theme: 'orange-vibrant', contrast: 'high' }));
    expect(resolveTheme({ theme: 'blue-baseline', variant: 'rainbow' }).theme).toBe('blue-baseline');
  });
  test('a component variant query does not change the global palette style', () => {
    const run = (pathname: string) => {
      const attrs: Record<string, string> = {};
      new Function('document', 'localStorage', 'location', 'matchMedia', themeBootScript())({ documentElement: { dataset: attrs, style: {} } }, { getItem: () => null, setItem() {} }, { pathname, search: '?theme=blue-baseline&variant=vibrant' }, () => ({ matches: true }));
      return attrs.theme;
    };
    expect(run('/components/toolbar/playground/')).toBe('blue-baseline');
    expect(run('/styles/themes/')).toBe('blue-vibrant');
  });
  test('a fresh browser follows the system without storing a manual mode', () => {
    const values = new Map<string, string>();
    const attrs: Record<string, string> = {};
    new Function('document', 'localStorage', 'location', 'matchMedia', themeBootScript())({ documentElement: { dataset: attrs, style: {} } }, { getItem: (key: string) => values.get(key), setItem: (key: string, value: string) => values.set(key, value) }, { search: '' }, () => ({ matches: false }));
    expect(attrs.themeMode).toBe('dark');
    expect(values.has('md3-site-mode')).toBe(false);
    expect(values.has('md3-preview-appearance')).toBe(false);
  });
  test('792 container pairs meet 4.5:1; every sheet contains every generated role', () => {
    let count = 0, worst = { ratio: 21, at: '' };
    for (const choice of themeChoices) for (const mode of ['light', 'dark'] as const) for (const contrast of THEME_CONTRASTS) {
      const palette = choicePalette(choice, mode, contrast);
      const sheet = choice.color === 'purple' ? readFileSync(`node_modules/material/dist/themes/${choice.theme}.css`, 'utf8') + readFileSync(`node_modules/material/dist/themes/${choice.theme}-contrast.css`, 'utf8') : choiceSheet(choice);
      expect(Object.keys(palette).length).toBeGreaterThanOrEqual(40);
      for (const [role, value] of Object.entries(palette)) expect(sheet.replaceAll(': ', ':').toLowerCase()).toContain(`--mtrl-sys-color-${role}:${value}`);
      for (const name of ['primary', 'secondary', 'tertiary']) {
        const ratio = contrastRatio(palette[name+'-container']!, palette['on-'+name+'-container']!)!;
        expect(ratio, `${choice.theme}/${mode}/${contrast}/${name}`).toBeGreaterThanOrEqual(4.5);
        if (ratio < worst.ratio) worst = { ratio, at: `${choice.theme}/${mode}/${contrast}/${name}` };
        count++;
      }
    }
    expect(count).toBe(792);
    console.log(`Container contrast: ${count} pairs; worst ${worst.ratio.toFixed(6)}:1 (${worst.at})`);
  });
  test('all six framework snippets use the actual seed, variant, mode and contrast; retheming preserves edits', () => {
    const state = normalizeComponentState('button', { theme: 'teal-vibrant', mode: 'dark', contrast: 'high' });
    for (const framework of ['vanilla', 'html', 'react', 'solid', 'vue', 'svelte'] as const) {
      const code = framework === 'vanilla' ? componentCode('button', state) : frameworkCode(framework, elementMeta('button')!, elementConfig('button', state), { theme: String(state.theme), mode: String(state.mode), contrast: String(state.contrast ?? 'standard') });
      expect(code, framework).toContain("createSchemeByName('#006a6a', { variant: 'vibrant', mode: 'dark', contrast: 1 })");
      expect(code).not.toContain('material/themes/teal');
      const next = codeWithTheme(framework, code + '\n// My own edit\n', { theme: 'pink-content', mode: 'light', contrast: 'medium' });
      expect(next).toContain('// My own edit');
      expect(next).not.toContain('#006a6a');
      expect(next).toContain("createSchemeByName('#b42579', { variant: 'content', mode: 'light', contrast: 0.5 })");
      expect(codeWithTheme(framework, next, { theme: 'pink-content', mode: 'light', contrast: 'medium' })).toBe(next);
    }
  });
});
