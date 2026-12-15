import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { addonFrameworks, addonSlugs, addons, supportsFramework } from '../src/shared/addons';
import { componentCode, initialComponentState } from '../src/shared/components';
import { FRAMEWORKS, frameworkCode } from '../src/shared/frameworks';
import { elementMeta } from '../src/server/elements-meta';
import { exampleCode, renderExample } from '../src/server/example-block';
import { materialPanel } from '../src/server/playground-panel';

const resolve = (path: string): string | undefined => {
  try { return Bun.resolveSync(path, import.meta.dir); } catch { return undefined; }
};
const scan = new Bun.Transpiler({ loader: 'js' });
const exported = (path: string) => new Set(scan.scan(readFileSync(resolve(path)!, 'utf8')).exports);
const wrapperExports = Object.fromEntries(['react', 'vue', 'svelte', 'solid'].map(id => [id, exported(`material-addons/${id}`)]));
const factoryExports = exported('material-addons');
const pascal = (slug: string) => slug.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase());

test('all registered add-ons advertise exactly the APIs the installed package exports', () => {
  expect(addonSlugs.length).toBeGreaterThanOrEqual(16);
  expect(Object.keys(addonFrameworks).sort()).toEqual([...addonSlugs].sort());
  for (const slug of addonSlugs) {
    const name = pascal(slug);
    expect(factoryExports.has(addons[slug].factory), slug).toBe(true);
    const actual = FRAMEWORKS.filter(({ id }) => id === 'vanilla'
      || (id === 'html' ? !!resolve(`material-addons/elements/${slug}`) && !!resolve(`material-addons/elements/css/${slug}`)
        : wrapperExports[id]?.has(id === 'vue' ? `M${name}` : name))).map(f => f.id);
    expect([...addonFrameworks[slug]], slug).toEqual(actual);
    expect(!!elementMeta(slug), slug).toBe(actual.includes('html'));
  }
});

for (const slug of addonSlugs) test(`${slug}: every offered tab imports existing package entries; unavailable code is omitted`, () => {
  const meta = elementMeta(slug);
  const config = addons[slug].config(initialComponentState(slug)) as Record<string, unknown>;
  const codes = exampleCode({ slug, config, handlers: [], actions: [] }).code;
  expect(Object.keys(codes).sort()).toEqual([...addonFrameworks[slug]].sort());
  const panel = materialPanel(addons[slug], slug, ['baseline'], !!meta);
  const tabs = [...panel.frameworks.matchAll(/<m-chip\b[^>]*\bvalue="([^"]+)"/g)].map(m => m[1]);
  expect(tabs).toEqual([...addonFrameworks[slug]]);
  const rendered = renderExample(`${slug}: {}`);
  for (const { id } of FRAMEWORKS) {
    const supported = supportsFramework(slug, id, !!meta);
    expect(rendered.includes(`data-framework="${id}"`)).toBe(supported);
    if (!supported) {
      if (meta && id !== 'vanilla') expect(() => frameworkCode(id, meta, config, { theme: 'baseline', mode: 'light' })).toThrow();
      continue;
    }
    const code = id === 'vanilla' ? componentCode(slug, initialComponentState(slug)) : codes[id]!;
    const imports = [...code.matchAll(/(?:from\s+|import\s*)['"](material-addons(?:\/[^'"]+)?)['"]/g)].map(m => m[1]!);
    // HTML snippets are body markup; their module registration is supplied by the preview.
    if (id === 'html') imports.push(`material-addons/elements/${slug}`, `material-addons/elements/css/${slug}`);
    expect(imports.length).toBeGreaterThan(0);
    for (const path of imports) expect(resolve(path), `${slug}/${id}: ${path}`).toBeDefined();
  }
});
