// The frameworks' logos (icons/brands/), for the playgrounds' and the code blocks' framework menus. Its own module:
// content.ts and playground-panel.ts both use it, and import each other's names otherwise.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dir, '../..');

/**
 * A framework's logo for its chip, from icons/brands/. All six chips render in one shadow
 * root, so every internal id (gradients: the Web Components logo's a…d, Solid's sheen)
 * is prefixed with the framework, and so is every url(#…) and href="#…" pointing at it.
 * Hidden from assistive technology: the chip's label names the framework.
 */
const LOGO_FILES: Record<string, string> = { vanilla: 'javascript', html: 'webcomponent', react: 'react', vue: 'vue', svelte: 'svelte', solid: 'solidjs' };
const logoCache = new Map<string, string>();
export function frameworkLogo(id: string): string {
  let svg = logoCache.get(id);
  if (svg === undefined) {
    const file = LOGO_FILES[id];
    const raw = file ? readFileSync(resolve(root, 'icons/brands', `${file}.svg`), 'utf8').trim() : '';
    const prefix = `fw-${id}-`;
    svg = raw
      .replace(/ id="([^"]+)"/g, (_, name: string) => ` id="${prefix}${name}"`)
      .replace(/url\(#([^)]+)\)/g, (_, name: string) => `url(#${prefix}${name})`)
      .replace(/href="#([^"]+)"/g, (_, name: string) => `href="#${prefix}${name}"`)
      // A logo's near-black ink (the Web Components logo's C) reads a variable, so a dark
      // page can lighten it (playground-material.css); its own black stays the default.
      .replace(/fill="#010101"/gi, 'fill="var(--brand-ink, #010101)"')
      .replace(/^<svg /, '<svg aria-hidden="true" focusable="false" ');
    logoCache.set(id, svg);
  }
  return svg;
}
