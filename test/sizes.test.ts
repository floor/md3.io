import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { handleRequest } from '../server';
import { componentSlugs } from '../src/shared/components';
import { isHiddenComponent } from '../src/shared/visibility';
import { addonSizes, componentSize, sizes } from '../src/server/sizes';
import { addonSlugs, allAddonSlugs } from '../src/shared/addons';
import { elementMeta } from '../src/server/elements-meta';

// data/sizes.json is written by `bun run sizes`: re-run it when mtrl changes version.
describe('component sizes', () => {
  test('are measured on the installed mtrl', () => {
    const { version, md3PreviewCommit } = JSON.parse(readFileSync('node_modules/material/package.json', 'utf8')) as {
      version: string; md3PreviewCommit?: string;
    };
    const publishedPin = JSON.parse(readFileSync('package.json', 'utf8')).dependencies.material;
    expect(sizes.material).toBe(md3PreviewCommit ? publishedPin : version);
  });

  test('cover every component, for the factory and the element', () => {
    // The components the site shows: a page kept off production (scaffold) has no measurement yet.
    const shown = componentSlugs.filter(slug => !isHiddenComponent(slug));
    expect(Object.keys(sizes.components).sort()).toEqual([...shown].sort());
    for (const slug of shown) for (const flavour of ['factory', 'element'] as const) {
      const size = sizes.components[slug]![flavour];
      expect(size.alone).toBeGreaterThan(size.added);
      expect(size.added).toBeGreaterThan(0);
    }
  });

  test('show on the component page, one line per flavour', async () => {
    const page = await (await handleRequest(new Request('http://localhost/components/button/playground/'))).text();
    const kb = (n: number) => (n / 1024).toFixed(1);
    expect(page).toMatch(new RegExp(`<span data-flavour="factory" [^>]*><strong>${kb(sizes.components.button!.factory.added)} KB</strong> gzip`));
    expect(page).toMatch(new RegExp(`<span data-flavour="element" hidden [^>]*><strong>${kb(sizes.components.button!.element.added)} KB</strong> gzip`));
  });
});

test('add-on sizes match the installed package and available flavours', () => {
  const { version, md3PreviewCommit } = JSON.parse(readFileSync('node_modules/material-addons/package.json', 'utf8')) as {
    version: string; md3PreviewCommit?: string;
  };
  // A from-source install keeps its repo version and carries the commit it was
  // built from: the data file then names the published pin, as for material.
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
  const publishedPin = pkg.dependencies?.['material-addons'] ?? pkg.devDependencies?.['material-addons'];
  expect(addonSizes?.addons).toBe(md3PreviewCommit ? publishedPin : version);
  const measured = Object.keys(addonSizes?.components ?? {});
  for (const slug of measured) expect(allAddonSlugs as readonly string[]).toContain(slug);
  for (const slug of addonSlugs) {
    expect(measured).toContain(slug);
    const size = componentSize(slug)!;
    expect(size.factory.added).toBeGreaterThan(0);
    expect(size.factory.alone).toBeGreaterThan(size.factory.added);
    expect(Boolean(size.element)).toBe(Boolean(elementMeta(slug)));
    if (size.element) expect(size.element.added).toBeGreaterThan(0);
  }
});
