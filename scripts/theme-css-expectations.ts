import assert from 'node:assert/strict';
import { THEME_ROLES } from '../src/shared/theme-engine';

// applyScheme leaves precisely these roles inherited from base.css.
export const INHERITED_FIXED_ROLES = [
  'primary-fixed', 'primary-fixed-dim', 'on-primary-fixed', 'on-primary-fixed-variant',
  'secondary-fixed', 'secondary-fixed-dim', 'on-secondary-fixed', 'on-secondary-fixed-variant',
  'tertiary-fixed', 'tertiary-fixed-dim', 'on-tertiary-fixed', 'on-tertiary-fixed-variant',
] as const;

/** Fail before any inheritance fallback can hide a lost declaration. */
export function checkedThemeRoles(css: string, mode: string, inherited: readonly string[] = []) {
  const contrast = css.indexOf('[data-theme-contrast');
  const standard = contrast < 0 ? css : css.slice(0, contrast);
  const at = standard.indexOf('[data-theme-mode=dark]');
  assert.ok(at >= 0, 'theme declares an explicit dark mode');
  const part = mode === 'light' ? standard.slice(0, at) : standard.slice(at);
  const roles = new Map<string, string | undefined>(THEME_ROLES.map(role => [role,
    [...part.matchAll(new RegExp(`--mtrl-sys-color-${role}:\\s*(#[0-9a-f]{6})`, 'gi'))].at(-1)?.[1]?.toLowerCase(),
  ]));
  // A mode-independent theme declaration aliases surface tint to the active primary.
  if (!roles.get('surface-tint') && /\[data-theme=[\w-]+\]\s*\{[^{}]*--mtrl-sys-color-surface-tint:\s*var\(--mtrl-sys-color-primary\)/.test(standard)) {
    roles.set('surface-tint', roles.get('primary'));
  }
  const missing = THEME_ROLES.filter(role => roles.get(role) === undefined);
  assert.deepEqual([...missing].sort(), [...inherited].sort(), `${mode}: exact inherited roles`);
  return roles;
}
