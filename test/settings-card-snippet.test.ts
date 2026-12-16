// The settings-card recipe's copyable snippet resolves every import and bundles cleanly
// for the browser (its live Chromium execution check runs in scripts/check-selection.ts).
import { expect, test } from 'bun:test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scrollSettingsCardCode } from '../src/server/component-properties';

/** Resolve bare specifiers to absolute filesystem paths so a temp entry bundles them. */
export const resolveSnippetImports = (code: string): string => code
  .replace(/(from\s*)'([^']+)'/g, (_, from: string, specifier: string) =>
    `${from}'${fileURLToPath(import.meta.resolve(specifier))}'`)
  .replace(/^import '([^']+)';/gm, (_, specifier: string) =>
    `import '${fileURLToPath(import.meta.resolve(specifier))}';`);

test('the recipe snippet resolves every import and bundles for the browser', async () => {
  const scratch = mkdtempSync(join(tmpdir(), 'settings-card-snippet-'));
  const entry = join(scratch, 'entry.ts');
  writeFileSync(entry, resolveSnippetImports(scrollSettingsCardCode()));
  const build = await Bun.build({ entrypoints: [entry], target: 'browser', minify: true });
  if (!build.success) throw new Error(build.logs.join('\n'));
  const artifact = build.outputs.find(output => output.path.endsWith('.js'));
  expect(artifact).toBeDefined();
  const text = await artifact!.text();
  expect(text.length).toBeGreaterThan(10_000);
  expect(text).not.toMatch(/^import\b/m);
});
