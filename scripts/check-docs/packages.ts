import { dirname, resolve } from 'node:path';

/** Use the add-ons package's dependency, which may differ from the site's vlist. */
export function docsPackageModules(root: string) {
  const addons = resolve(root, 'node_modules/material-addons');
  const served = [
    { url: '/material/', dirs: [resolve(root, 'node_modules/material/dist'), dirname(Bun.resolveSync('material', root))] },
    { url: '/addons/', dirs: [resolve(addons, 'dist'), dirname(Bun.resolveSync('material-addons', root))] },
    { url: '/vlist/', dirs: [dirname(Bun.resolveSync('vlist', addons))] },
  ];
  const moduleURL = (specifier: string, from: string) => {
    // Styles already load through the harness's links.
    if (/^material(?:-addons)?\/(?:styles|themes)(?:\/|$)|\.css$/.test(specifier)) return 'data:text/javascript,';
    // All examples use the site's material; vlist belongs to its importing add-on.
    const file = Bun.resolveSync(specifier, /^material(?:\/|$)/.test(specifier) ? root : from);
    for (const { url, dirs } of served) for (const dir of dirs) {
      if (file.startsWith(dir + '/')) return url + file.slice(dir.length + 1);
    }
    throw new Error(`${specifier} resolves outside the served packages: ${file}`);
  };
  return { served, moduleURL };
}
