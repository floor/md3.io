import { existsSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

/**
 * Add-ons that live on material-addons `main` before they ship on npm.
 * Each maps its site slug to the built entry in the installed material-addons package.
 */
export const OPTIONAL_ADDON_ENTRIES: Readonly<Record<string, string>> = {
  accordion: 'dist/components/accordion/index.mjs',
  'virtual-list': 'dist/components/virtual-list/index.mjs',
};

const isServerRuntime = (): boolean => typeof process !== 'undefined' && typeof process.versions?.bun === 'string';

/** Real directory of the installed material-addons package, or null if absent. */
export function resolveAddonsDir(root?: string): string | null {
  if (!isServerRuntime()) return null;
  const base = root ?? (typeof import.meta.dir === 'string' ? resolve(import.meta.dir, '../..') : process.cwd());
  const manifest = resolve(base, 'node_modules/material-addons/package.json');
  if (!existsSync(manifest)) return null;
  try {
    return dirname(realpathSync(manifest));
  } catch {
    return null;
  }
}

/** Whether an optional add-on is provided by the material-addons package at `addonsDir`. */
export function checkOptionalAddon(slug: string, addonsDir: string | null): boolean {
  const entry = OPTIONAL_ADDON_ENTRIES[slug];
  if (!entry) return true;
  if (!addonsDir || !isServerRuntime()) return false;
  return existsSync(resolve(addonsDir, entry));
}

/** Every optional add-on slug present in `addonsDir`. */
export function installedOptionalAddons(addonsDir = resolveAddonsDir()): ReadonlySet<string> {
  return new Set(Object.keys(OPTIONAL_ADDON_ENTRIES).filter(slug => checkOptionalAddon(slug, addonsDir)));
}

export const availableOptionalAddons: ReadonlySet<string> = installedOptionalAddons();

export const isOptionalAddonAvailable = (slug: string): boolean =>
  !(slug in OPTIONAL_ADDON_ENTRIES) || availableOptionalAddons.has(slug);
