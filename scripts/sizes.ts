// Measures what each component costs an app and writes data/sizes.json, which the
// component pages show. Every number is minified JS plus CSS, gzip level 9, as
// Bun's bundler builds it:
//
// - alone: the initial load of a page that uses only this component, with the
//   base stylesheet. Chunks it loads on demand (the button's progress) are `lazy`.
// - added: what it adds on top of material's shared core, which a page pays once
//   whatever it uses: the base stylesheet and material/core, plus for web components
//   defineElement and the shadow ripple styles. It is the core with this component
//   minus the core alone, so a component another one contains (select contains
//   text-field and menu) still shows its own cost.
//
// For both flavours: the factory (Vanilla) and the web component (the element,
// which the React, Vue, Svelte and Solid adapters render).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { components, componentSlugs, optInAddonFactories, optInFactories } from "../src/shared/components";
import { addonSlugs, isAddon } from "../src/shared/addons";
import { isHiddenComponent } from "../src/shared/visibility";
import { elementMeta } from "../src/server/elements-meta";

const root = resolve(import.meta.dir, "..");
const work = resolve(root, "dist/sizes");
const mtrl = resolve(root, "node_modules/material");
const measureAddons = process.argv.includes("--addons");
const slugs = measureAddons ? addonSlugs : componentSlugs.filter(slug => !isHiddenComponent(slug));

type Flavour = "factory" | "element";
const pascal = (slug: string): string => slug.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase());

// The import a page writes: the factory's creator, or the element's define function.
function imports(slug: string, flavour: Flavour, id: string): string {
  if (isAddon(slug)) {
    if (flavour === "element") {
      const elementName = elementMeta(slug)?.name ?? slug;
      const define = `define${pascal(elementName)}`;
      return `import "material-addons/elements/css/${slug}";\nimport { ${define} as ${id} } from "material-addons/elements/${slug}";\n${id}();\n`;
    }
    const styles = components[slug].styles.map(style => `import "material/styles/${style}";\n`).join("");
    const from = optInAddonFactories[slug] ? `material-addons/${optInAddonFactories[slug]}` : "material-addons";
    return `${styles}import "material-addons/styles";\nimport { ${components[slug].factory} as ${id} } from "${from}";\nglobalThis.${id} = ${id};\n`;
  }
  // The library keeps these module paths under the new component names.
  const moduleSlug = slug === "app-bar" ? "top-app-bar" : slug === "navigation-drawer" ? "drawer" : slug === "scroll-fields" ? "scroll-field" : slug;
  if (flavour === "element") {
    const define = `define${pascal(moduleSlug)}`;
    // An opt-in element (segmented-button, scroll-fields) is outside material/elements: its own entry.
    const from = optInFactories[slug] ? `material/components/${moduleSlug}/element` : "material/elements";
    return `import "material/elements/css/${moduleSlug}";\nimport { ${define} as ${id} } from "${from}";\n${id}();\n`;
  }
  const index = readFileSync(resolve(mtrl, "dist/components", moduleSlug, "index.js"), "utf8");
  const creator = /export default|as default\b|export \{ default(?: \}|,)/.test(index) ? `import ${id} from` : `import { create${pascal(moduleSlug)} as ${id} } from`;
  return `import "material/styles/${moduleSlug}";\n${creator} "material/components/${moduleSlug}";\nglobalThis.${id} = ${id};\n`;
}
const entry = (list: string[], flavour: Flavour): string =>
  `import "material/styles/base";\n${list.map((slug, i) => imports(slug, flavour, `c${i}`)).join("")}`;
const core = (flavour: Flavour): string =>
  `import * as core from "material/core";\nglobalThis.core = core;\n` +
  (flavour === "element" ? `import "material/elements/css/ripple";\nimport { defineElement } from "material/elements";\nglobalThis.defineElement = defineElement;\n` : "");

interface Size { initial: number; lazy: number }

// Builds an entry with code splitting; the initial load is the entry, the chunks it
// imports statically and the CSS. Chunks reached only through import() are lazy.
async function measure(name: string, source: string): Promise<Size> {
  const file = resolve(work, `${name}.ts`);
  await writeFile(file, source);
  const result = await Bun.build({ entrypoints: [file], target: "browser", minify: true, splitting: true, format: "esm" });
  if (!result.success) throw new AggregateError(result.logs, `${name}: build failed`);
  const texts = new Map<string, string>();
  for (const output of result.outputs) texts.set(output.path.replace(/^\.\//, ""), await output.text());
  const entryPath = result.outputs.find(o => o.kind === "entry-point")!.path.replace(/^\.\//, "");
  const initial = new Set<string>();
  const visit = (path: string): void => {
    if (initial.has(path)) return;
    initial.add(path);
    for (const [, dep] of texts.get(path)!.matchAll(/(?:from|import)\s*["']\.\/([^"']+)["']/g)) if (texts.has(dep!)) visit(dep!);
  };
  visit(entryPath);
  for (const path of texts.keys()) if (path.endsWith(".css")) initial.add(path);
  const size = { initial: 0, lazy: 0 };
  for (const [path, text] of texts) size[initial.has(path) ? "initial" : "lazy"] += gzipSync(text, { level: 9 }).length;
  return size;
}

await mkdir(work, { recursive: true });
const sizes: Record<string, Record<Flavour, { alone: number; lazy: number; added: number }>> = {};
const shared: Record<Flavour, number> = { factory: 0, element: 0 };
for (const flavour of ["factory", "element"] as const) {
  shared[flavour] = (await measure(`${flavour}-core`, core(flavour) + entry([], flavour))).initial;
  for (const slug of slugs) {
    if (measureAddons && flavour === "element" && !elementMeta(slug)) continue;
    const alone = await measure(`${flavour}-${slug}`, entry([slug], flavour));
    const withCore = await measure(`${flavour}-core-${slug}`, core(flavour) + entry([slug], flavour));
    (sizes[slug] ??= {} as never)[flavour] = { alone: alone.initial, lazy: alone.lazy, added: withCore.initial - shared[flavour] };
  }
  console.log(`${flavour}: core ${(shared[flavour] / 1024).toFixed(1)} KB`);
}

const { version } = JSON.parse(await readFile(resolve(mtrl, "package.json"), "utf8")) as { version: string };
await mkdir(resolve(root, "data"), { recursive: true });
const addonsVersion = measureAddons
  ? (JSON.parse(await readFile(resolve(root, "node_modules/material-addons/package.json"), "utf8")) as { version: string }).version
  : undefined;
const filename = measureAddons ? "addon-sizes.json" : "sizes.json";
await writeFile(resolve(root, "data", filename), `${JSON.stringify({ material: version, ...(addonsVersion ? { addons: addonsVersion } : {}), measured: new Date().toISOString().slice(0, 10), gzip: 9, core: shared, components: sizes }, null, 2)}\n`);
for (const slug of slugs) {
  const { factory, element } = sizes[slug]!;
  const kb = (n: number): string => `${(n / 1024).toFixed(1)}`;
  console.log(`${slug.padEnd(18)} factory ${kb(factory.alone)} (+${kb(factory.added)})  ${element ? `element ${kb(element.alone)} (+${kb(element.added)})` : "factory only"}${factory.lazy ? `  lazy ${kb(factory.lazy)}` : ""}`);
}
