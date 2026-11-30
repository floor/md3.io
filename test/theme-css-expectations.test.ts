import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { checkedThemeRoles, INHERITED_FIXED_ROLES } from '../scripts/theme-css-expectations';
import { THEME_STYLES } from '../src/shared/theme-choice';

test('only the twelve fixed roles may be inherited; a lost primary fails in either mode', () => {
  for (const name of ['orange-baseline', 'blue-baseline']) {
    const css = readFileSync(`dist/material/themes/${name}.css`, 'utf8');
    for (const mode of ['light', 'dark']) {
      expect(() => checkedThemeRoles(css, mode, INHERITED_FIXED_ROLES)).not.toThrow();
      const damaged = css.replace(/--mtrl-sys-color-primary:\s*#[0-9a-f]{6};?/gi, '');
      expect(() => checkedThemeRoles(damaged, mode, INHERITED_FIXED_ROLES)).toThrow('exact inherited roles');
    }
  }
  for (const style of THEME_STYLES) for (const mode of ['light', 'dark']) {
    expect(() => checkedThemeRoles(readFileSync(`dist/material/themes/${style.id}.css`, 'utf8'), mode)).not.toThrow();
  }
});
