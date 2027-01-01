import { mkdir, cp, writeFile, readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const args = process.argv.slice(2);
const materialOnly = args.includes('--material-only');
const rootFlagIndex = args.indexOf('--root');
const scriptRoot = resolve(import.meta.dir, '..');
const root = rootFlagIndex >= 0 && args[rootFlagIndex + 1] ? resolve(args[rootFlagIndex + 1]!) : scriptRoot;
const { choiceSheet } = await import(resolve(root, 'scripts/theme-chooser-sheets.ts')) as typeof import('./theme-chooser-sheets');
const { themeChoices } = await import(resolve(root, 'src/shared/theme-choice.ts')) as typeof import('../src/shared/theme-choice');
const { bundleCss, stylesheetBundles } = await import(resolve(root, 'src/server/css.ts')) as typeof import('../src/server/css');
const { installedOptionalAddons, OPTIONAL_ADDON_ENTRIES, resolveAddonsDir } = await import(resolve(root, 'src/shared/addon-availability.ts')) as typeof import('../src/shared/addon-availability');
const availableAddons = [...installedOptionalAddons(resolveAddonsDir(root))];
const hasAccordion = availableAddons.includes('accordion');
const hasVirtualList = availableAddons.includes('virtual-list');
const outdir = resolve(root, 'dist');
await mkdir(outdir, { recursive: true });
// Build content-hashed local AVIF/WebP/JPEG photos before bundling client scripts
// so catalog and preview bundles can import the generated photo maps.
const hasPhotoMaps = existsSync(resolve(outdir, 'photo-catalog-map.json')) && existsSync(resolve(outdir, 'photo-preview-map.json'));
if (!materialOnly || !hasPhotoMaps) {
  const photos = Bun.spawnSync(['bun', resolve(root, 'scripts/build-photos.ts')], { cwd: root, stdout: 'inherit', stderr: 'inherit' });
  if (photos.exitCode !== 0) process.exit(1);
}
// What the examples show (assets/playground/*.json) names its photos by their public address, for whoever copies it; the
// site's own scripts read the same file with the photos the site serves.
const { PHOTO_URLS, photoKeyOf } = await import(resolve(root, 'src/shared/photo-urls.ts')) as typeof import('../src/shared/photo-urls');
const localPhotos = JSON.parse(await readFile(resolve(outdir, 'photo-preview-map.json'), 'utf8')) as Record<string, string>;
const withLocalPhotos = (text: string) => text.replace(PHOTO_URLS, url => localPhotos[photoKeyOf(url) ?? ''] ?? url);
const options = { outdir, naming: { entry: '[name].[ext]', chunk: 'chunk-[hash].[ext]' }, target: 'browser', splitting: true, minify: true, sourcemap: 'external' } as const;
// Every page script is bundled together, so material is there once: in separate groups each had its own copy, and a page
// that used two of them loaded both and found its elements "already defined by another script".
// The lifecycle registry stays a file of its own.
const groups = [
  ...(!materialOnly || !existsSync(resolve(outdir, 'page-lifecycle.js')) ? [['page-lifecycle']] : []),
  ['site', 'playground', 'preview', 'styles', 'theme-app', 'colour-lab', 'specs', 'playground-material', 'catalog', 'device-frame'],
];
for (const names of groups) {
  const result = await Bun.build({ ...options,
    entrypoints: names.map(name => resolve(root, `src/client/${name}.ts`)),
    plugins: [{ name: 'page-lifecycle', setup(build) {
      build.onResolve({ filter: /(?:^|\/)page-lifecycle$/ }, () => ({ path: '/dist/page-lifecycle.js', external: true }));
      build.onResolve({ filter: /(?:^|\/)photo-catalog-map$/ }, () => ({ path: resolve(outdir, 'photo-catalog-map.json') }));
      build.onResolve({ filter: /(?:^|\/)photo-preview-map$/ }, () => ({ path: resolve(outdir, 'photo-preview-map.json') }));
      build.onLoad({ filter: /\/assets\/playground\/[\w-]+\.json$/ }, async ({ path }) => ({ contents: withLocalPhotos(await readFile(path, 'utf8')), loader: 'json' }));
      // Browser bundles cannot import node:fs: inline the installed optional add-on set
      // computed at build time, and swap optional-addon shims for real package entries when present.
      build.onResolve({ filter: /(?:^|\/)addon-availability$/ }, () => ({ path: 'addon-availability', namespace: 'optional-addons' }));
      build.onLoad({ filter: /^addon-availability$/, namespace: 'optional-addons' }, () => ({
        contents: `export const OPTIONAL_ADDON_ENTRIES = ${JSON.stringify(OPTIONAL_ADDON_ENTRIES)};\nexport const availableOptionalAddons = new Set(${JSON.stringify(availableAddons)});\nexport const isOptionalAddonAvailable = (slug) => !(slug in OPTIONAL_ADDON_ENTRIES) || availableOptionalAddons.has(slug);\n`,
        loader: 'js',
      }));
      if (hasAccordion) {
        build.onResolve({ filter: /(?:^|\/)optional-addons\/accordion-factory$/ }, () => ({ path: 'accordion-factory', namespace: 'optional-addons' }));
        build.onLoad({ filter: /^accordion-factory$/, namespace: 'optional-addons' }, () => ({
          contents: `export { createAccordion } from 'material-addons/components/accordion';\n`,
          loader: 'js',
          resolveDir: root,
        }));
        build.onResolve({ filter: /(?:^|\/)optional-addons\/accordion-element$/ }, () => ({ path: 'accordion-element', namespace: 'optional-addons' }));
        build.onLoad({ filter: /^accordion-element$/, namespace: 'optional-addons' }, () => ({
          contents: `import 'material-addons/elements/css/accordion';\nexport { defineAccordionList } from 'material-addons/elements/accordion';\n`,
          loader: 'js',
          resolveDir: root,
        }));
      }
      if (hasVirtualList) {
        build.onResolve({ filter: /(?:^|\/)optional-addons\/virtual-list-factory$/ }, () => ({ path: 'virtual-list-factory', namespace: 'optional-addons' }));
        build.onLoad({ filter: /^virtual-list-factory$/, namespace: 'optional-addons' }, () => ({
          contents: `export { createVirtualList } from 'material-addons/virtual-list';\n`,
          loader: 'js',
          resolveDir: root,
        }));
      }
    } }],
  });
  if (!result.success) {
    for (const log of result.logs) console.error(log);
    process.exit(1);
  }
}
// Bun links node_modules/material file by file; copy from the real checkout so cp never
// has to recreate those links over files already in dist.
const mtrlDist = resolve(dirname(realpathSync(resolve(root, 'node_modules/material/package.json'))), 'dist');
await cp(resolve(mtrlDist, 'styles'), resolve(outdir, 'material/styles'), { recursive: true });
await cp(resolve(mtrlDist, 'themes'), resolve(outdir, 'material/themes'), { recursive: true });
for (const choice of themeChoices.filter(c => c.color !== 'purple')) await writeFile(resolve(outdir, 'material/themes', `${choice.theme}.css`), choiceSheet(choice));
// material-addons' light-DOM styles are that package's one stylesheet; an example frame
// using an addons component links it (server.ts's addonsStylesheet).
if (!materialOnly || !existsSync(resolve(outdir, 'material-addons/styles.css'))) {
  await mkdir(resolve(outdir, 'material-addons'), { recursive: true });
  await cp(resolve(root, 'node_modules/material-addons/dist/styles.css'), resolve(outdir, 'material-addons/styles.css'));
}
// The elements' pre-upgrade rules, for the components overview's cards.
await cp(resolve(mtrlDist, 'elements/preupgrade.css'), resolve(outdir, 'material/elements/preupgrade.css'));
// The elements' shadow-root stylesheets, for material/ssr's link mode: one shared,
// cacheable copy instead of every server-rendered element carrying its own
// (src/server/playground-panel.ts). The folder is named for its content, so its
// URLs are cached for a year (isImmutableAsset), and base.json tells the server
// where it is. Kept out of dist/material and dist/css: the manifest does not
// re-hash these files one by one.
const elementCss = resolve(mtrlDist, 'elements/css');
const elementCssFiles = (await readdir(elementCss, { recursive: true })).filter(name => name.endsWith('.css')).sort();
const elementCssHash = createHash('sha256');
for (const name of elementCssFiles) elementCssHash.update(name).update(await readFile(resolve(elementCss, name)));
const elementCssDir = `element-css/${elementCssHash.digest('hex').slice(0, 10)}`;
await cp(elementCss, resolve(outdir, elementCssDir), { recursive: true, filter: source => !/\.(js|ts)$/.test(source) });
await writeFile(resolve(outdir, 'element-css/base.json'), JSON.stringify({ base: `/dist/${elementCssDir}/` }));
// One minified stylesheet per page type (dist/css/<page>.css), in the link order
// the pages used to request. See stylesheetBundles.
const cssDir = resolve(outdir, 'css');
const bundleNames = Object.keys(stylesheetBundles) as (keyof typeof stylesheetBundles)[];
if (!materialOnly || bundleNames.some(name => !existsSync(resolve(cssDir, `${name}.css`)))) {
  await mkdir(cssDir, { recursive: true });
  await Promise.all(bundleNames.map(async name => {
    await writeFile(resolve(cssDir, `${name}.css`), bundleCss(name));
  }));
}
// Hashed names for every asset the HTML links, and the manifest the server reads.
const manifest = Bun.spawnSync(['bun', resolve(scriptRoot, 'scripts/write-asset-manifest.ts'), '--root', root], { cwd: root, stdout: 'inherit', stderr: 'inherit' });
if (manifest.exitCode !== 0) process.exit(1);
console.log(materialOnly ? 'Rebuilt Material client bundles and preview assets.' : 'Built site, component playgrounds, and Material preview assets.');
