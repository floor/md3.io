// Named, data-backed figures in Docs. Card flow inside material's scaffold is the only layout needed so far.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderScaffold } from 'material/components/scaffold/server';
import { defineLayout, type LayoutInput } from 'material/components/scaffold';
import { renderElement } from 'material/ssr';
import { FRAMEWORKS, type Framework } from '../shared/frameworks';
import { renderPlaygrounds } from '../client/playground/render';
import { frameworkLogo, renderStyles } from './playground-panel';
import { escapeHTML, highlightCode } from './content';

export interface LayerCard { name: string; text: string; paths: string[] }
export interface DocsFigure { kind: 'card-flow' | 'stack'; label: string; flow: LayerCard[]; aside: LayerCard }
/** A pane of a live scaffold figure: the app's markup, or a scaffold of its own (nesting). */
export interface ScaffoldFigurePane { slot: string; html?: string; scaffold?: ScaffoldFigureSpec }
export interface ScaffoldFigureSpec { layout: string | LayoutInput<string>; attributes?: Record<string, string>; children: ScaffoldFigurePane[] }
/** A live scaffold in a box the reader can resize: material's own element, rendered by its server entry. */
export interface ScaffoldFigure { kind: 'scaffold'; label: string; width?: number; height?: number; scaffold: ScaffoldFigureSpec }

/** The scaffold, nested ones included, rendered by material's server entry: the same markup the element upgrades in place. */
function scaffoldMarkup(spec: ScaffoldFigureSpec, slot?: string): string {
  const layout = typeof spec.layout === 'string' ? spec.layout : defineLayout(spec.layout);
  const children = spec.children.map(child => child.scaffold ? scaffoldMarkup(child.scaffold, child.slot) : `<div slot="${escapeHTML(child.slot)}" class="docs-scaffold__pane">${child.html ?? ''}</div>`).join('');
  return renderScaffold({ ...spec.attributes, ...(slot ? { slot } : {}), layout }, '', { trustedChildren: children });
}
function scaffoldFigure(name: string, spec: ScaffoldFigure): string {
  const size = `--docs-scaffold-width: ${spec.width ?? 960}px; --docs-scaffold-height: ${spec.height ?? 420}px`;
  return `<figure class="docs-figure docs-scaffold" data-doc-figure="${escapeHTML(name)}" aria-label="${escapeHTML(spec.label)}">`
    + `<div class="docs-scaffold__box catalog-visual catalog-visual--scaffold" style="${size}">${scaffoldMarkup(spec.scaffold)}</div>`
    + `<figcaption class="docs-scaffold__caption"><span>${escapeHTML(spec.label)}. Drag the corner to resize.</span> <output data-scaffold-size aria-live="polite"></output></figcaption></figure>`;
}
/**
 * A layer diagram drawn in the page's own tokens (the owner, 2026-12-02: a diagram, not a playground):
 * the flow runs from its core down, its aside runs beside every layer, and it follows the theme
 * and the mode. The list keeps the reading order, first layer first; no script, no extra stylesheet.
 */
function stackFigure(spec: DocsFigure): string {
  const paths = (card: LayerCard) => `<span class="layer-stack__paths">${card.paths.map(path => `<code>${escapeHTML(path)}</code>`).join('')}</span>`;
  const layer = (card: LayerCard, i: number) => `<li class="layer-stack__layer" data-level="${i}"><span class="layer-stack__name">${escapeHTML(card.name)}</span><span class="layer-stack__text">${escapeHTML(card.text)}</span>${paths(card)}</li>`;
  return `<figure class="layer-stack" aria-label="${escapeHTML(spec.label)}"><ol class="layer-stack__flow">${spec.flow.map(layer).join('')}</ol>`
    + `<div class="layer-stack__aside"><span class="layer-stack__name">${escapeHTML(spec.aside.name)}</span><span class="layer-stack__text">${escapeHTML(spec.aside.text)}</span>${paths(spec.aside)}</div></figure>`;
}
const root = resolve(import.meta.dir, '../..');
const diagramCss = `.docs-flow { display: grid; gap: 8px; }
.docs-flow > span { text-align: center; color: var(--mtrl-sys-color-on-surface-variant); }
.docs-flow code { display: block; }`;
export const docsFigureCss = `.docs-figure { margin: 24px 0; min-width: 0; }
.docs-figure .playground { display: block; padding: 48px 24px; background: var(--mtrl-sys-color-surface-container-low); font-size: 14px; line-height: 20px; }
.docs-figure .playground p { margin: 0; font: inherit; color: inherit; }
.docs-figure .playground code { font-size: inherit; color: inherit; padding: 0; background: transparent; white-space: normal; overflow-wrap: anywhere; }
${diagramCss}
@media (max-width: 599px) { .docs-figure .playground { padding: 44px 12px; } }
.docs-scaffold__box { width: min(var(--docs-scaffold-width), 100%); max-width: 100%; min-width: 280px; height: var(--docs-scaffold-height); resize: horizontal; overflow: hidden; border-radius: var(--mtrl-sys-shape-corner-large, 16px); background: var(--mtrl-sys-color-surface-container-low); outline: 1px solid var(--mtrl-sys-color-outline-variant); }
/* On a component page the catalog's visual is a flex box: the figure's is a block, the scaffold its full width. */
.docs-scaffold__box.catalog-visual { display: block; position: relative; }
.docs-scaffold__box > m-scaffold { width: 100%; height: 100%; }
.docs-scaffold__pane { box-sizing: border-box; height: 100%; padding: 16px; overflow: auto; border-radius: var(--mtrl-sys-shape-corner-medium, 12px); background: var(--mtrl-sys-color-surface); color: var(--mtrl-sys-color-on-surface); font-size: 14px; line-height: 20px; }
.docs-scaffold__pane h3 { margin: 0 0 8px; font-size: 16px; line-height: 24px; }
.docs-scaffold__pane p { margin: 0 0 8px; }
.docs-scaffold__pane button { display: block; width: 100%; margin: 0 0 4px; padding: 8px 12px; border: 0; border-radius: 8px; text-align: start; font: inherit; color: inherit; background: var(--mtrl-sys-color-surface-container); cursor: pointer; }
.docs-scaffold__pane button[aria-current="true"] { background: var(--mtrl-sys-color-secondary-container); color: var(--mtrl-sys-color-on-secondary-container); }
.docs-scaffold__pane m-scaffold { height: 100%; }
.docs-scaffold__caption { margin-top: 8px; color: var(--mtrl-sys-color-on-surface-variant); font-size: 14px; }
.docs-scaffold__caption output { font-family: var(--md3-code-font, ui-monospace, monospace); color: var(--mtrl-sys-color-on-surface); }`;
/**
 * The scaffold's Overview, with its live figures (data/docs/scaffold.json) placed among the M3 sections: your own layout
 * after Layouts, a scaffold in a pane after Regions. Each is a section as the Overview's others are, its stage the live
 * element in a box the reader resizes.
 */
export function withScaffoldLive<T extends { html: string; toc: { id: string; title: string }[] }>(overview: T): T {
  const figures = docsFigures('scaffold');
  const section = (key: string, title: string, text: string, name: string) => {
    const spec = figures[name];
    if (spec?.kind !== 'scaffold') throw new Error(`Unknown scaffold figure ${name}`);
    return `<section class="property-section" aria-labelledby="property-${key}"><div class="property-section__heading"><div><h2 id="property-${key}">${escapeHTML(title)}</h2><p>${text}</p></div></div>${scaffoldFigure(name, spec)}</section>`;
  };
  const custom = section('custom', 'Your own layout', 'Two panes of your own, one fixed and one flexible, defined as data. This inbox is 248px and hides when one pane fits; from 600px both show, once the message keeps 320px beside it.', 'custom-layout');
  const nested = section('nested', 'A scaffold in a pane', 'A pane can hold a scaffold of its own. The inner one follows its pane, not the window: the thread\'s details show from 520px of the mail pane, whatever the frame around it does.', 'nested');
  const before = (html: string, marker: string, add: string) => { const at = html.indexOf(marker); if (at < 0) throw new Error(`No ${marker} in the scaffold Overview`); return html.slice(0, at) + add + html.slice(at); };
  let html = before(overview.html, '<section class="property-section" aria-labelledby="property-breakpoint">', custom);
  const regions = html.indexOf('<section class="property-section" aria-labelledby="property-region">');
  if (regions < 0) throw new Error('No Regions section in the scaffold Overview');
  const regionsEnd = html.indexOf('</section>', regions) + '</section>'.length;
  html = html.slice(0, regionsEnd) + nested + html.slice(regionsEnd);
  const toc = overview.toc.flatMap(item => item.id === 'property-layout' ? [item, { id: 'property-custom', title: 'Your own layout' }]
    : item.id === 'property-region' ? [item, { id: 'property-nested', title: 'A scaffold in a pane' }] : [item]);
  return { ...overview, html, toc };
}
export function docsFigures(slug: string): Record<string, DocsFigure | ScaffoldFigure> {
  if (!/^[a-z-]+$/.test(slug)) return {};
  const file = resolve(root, 'data/docs', `${slug}.json`);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
}
const body = (card: LayerCard) => `<p>${escapeHTML(card.text)}</p>${card.paths.map(path => `<code>${escapeHTML(path)}</code>`).join('')}`;
/** The same public attributes and slotted content feed SSR and every element/framework code rendering. */
function markup(spec: DocsFigure, framework: Exclude<Framework, 'vanilla'> | 'ssr'): string {
  if (spec.kind !== 'card-flow') throw new Error(`Unknown Docs figure kind: ${spec.kind}`);
  if (framework === 'ssr') {
    const ssrCard = (value: LayerCard) =>
      renderElement('m-card', { variant: 'filled', headline: value.name }, body(value), renderStyles);
    const flow = `<div class="docs-flow" slot="main">${spec.flow.map((value, i) => `${ssrCard(value)}${i < spec.flow.length - 1 ? '<span aria-hidden="true">↓</span>' : ''}`).join('')}${ssrCard(spec.aside)}</div>`;
    return renderScaffold({ layout: 'single-pane' }, '', { trustedChildren: flow });
  }
  const tag = framework === 'html' ? 'm-card' : framework === 'vue' ? 'MCard' : 'Card';
  const cls = framework === 'react' ? 'className' : 'class';
  const card = (value: LayerCard) => `<${tag} variant="filled" headline="${escapeHTML(value.name)}">${body(value)}</${tag}>`;
  const steps = [...spec.flow.map((value, i) => `    ${card(value)}${i < spec.flow.length - 1 ? '\n    <span aria-hidden="true">↓</span>' : ''}`), `    ${card(spec.aside)}`].join('\n');
  if (framework === 'html') {
    return `<m-scaffold layout="single-pane">\n  <div class="docs-flow" slot="main">\n${steps}\n  </div>\n</m-scaffold>`;
  }
  if (framework === 'react' || framework === 'solid') {
    return `    <Scaffold\n      layout="single-pane"\n      main={\n        <div ${cls}="docs-flow">\n${steps.replaceAll('\n    ', '\n          ').replace(/^    /, '          ')}\n        </div>\n      }\n    />`;
  }
  if (framework === 'vue') {
    return `  <MScaffold layout="single-pane">\n    <template #main>\n      <div class="docs-flow">\n${steps.replaceAll('\n    ', '\n        ').replace(/^    /, '        ')}\n      </div>\n    </template>\n  </MScaffold>`;
  }
  return `<Scaffold layout="single-pane">\n  {#snippet main()}\n    <div class="docs-flow">\n${steps.replaceAll('\n    ', '\n      ').replace(/^    /, '      ')}\n    </div>\n  {/snippet}\n</Scaffold>`;
}
export function docsFigureCode(spec: DocsFigure): Record<Framework, string> {
  if (spec.kind !== 'card-flow') throw new Error(`Unknown Docs figure kind: ${spec.kind}`);
  const q = (text: string) => `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
  const call = (value: LayerCard) => `card(${[value.name, value.text, ...value.paths].map(q).join(', ')})`;
  const styles = `\`\n${diagramCss}\n\``;
  const vanilla = [
    "import 'material/styles/base';",
    "import 'material/styles/card';",
    "import 'material/styles/scaffold';",
    "import { createCard } from 'material';",
    "import createScaffold from 'material/components/scaffold';",
    '',
    `document.head.append(Object.assign(document.createElement('style'), { textContent: ${styles} }));`,
    '',
    'const card = (title, text, ...paths) => createCard({',
    "  variant: 'filled',",
    '  header: { title },',
    '  content: {',
    '    text,',
    "    children: paths.map(path => Object.assign(document.createElement('code'), { textContent: path })),",
    '  },',
    '}).element;',
    '',
    "const arrow = () => Object.assign(document.createElement('span'), { ariaHidden: 'true', textContent: '↓' });",
    "const flow = document.createElement('div');",
    "flow.className = 'docs-flow';",
    'flow.append(',
    ...spec.flow.flatMap((value, i) => [`  ${call(value)},`, ...(i < spec.flow.length - 1 ? ['  arrow(),'] : [])]),
    `  ${call(spec.aside)},`,
    ');',
    '',
    'const scaffold = createScaffold({',
    "  layout: 'single-pane',",
    '  panes: { main: flow },',
    '});',
    'document.body.append(scaffold.element);',
    '',
  ].join('\n');
  const html = `<style>\n${diagramCss}\n</style>\n${markup(spec, 'html')}\n<script type="module">\nimport 'material/styles/base-elements';\nimport 'material/elements/css/card';\nimport 'material/elements/css/scaffold';\nimport { defineCard } from 'material/elements';\nimport { defineScaffold } from 'material/components/scaffold/element';\ndefineCard();\ndefineScaffold();\n</script>\n`;
  const react = `import 'material/styles/base-elements';\nimport { Card } from 'material/react';\nimport { Scaffold } from 'material/react/scaffold';\n\nconst styles = ${styles};\n\nexport function Example() {\n  return (\n    <>\n      <style>{styles}</style>\n${markup(spec, 'react').replaceAll('\n', '\n  ').replace(/^/, '  ')}\n    </>\n  );\n}\n`;
  const solid = `import 'material/styles/base-elements';\nimport { Card } from 'material/solid';\nimport { Scaffold } from 'material/solid/scaffold';\n\nconst styles = ${styles};\n\nexport function Example() {\n  return (\n    <>\n      <style>{styles}</style>\n${markup(spec, 'solid').replaceAll('\n', '\n  ').replace(/^/, '  ')}\n    </>\n  );\n}\n`;
  const vue = `<script setup>\nimport 'material/styles/base-elements';\nimport { MCard } from 'material/vue';\nimport { MScaffold } from 'material/vue/scaffold';\n</script>\n<template>\n${markup(spec, 'vue')}\n</template>\n<style>\n${diagramCss}\n</style>\n`;
  const svelte = `<script>\nimport 'material/styles/base-elements';\nimport { Card } from 'material/svelte';\nimport Scaffold from 'material/svelte/scaffold';\n</script>\n${markup(spec, 'svelte')}\n<style>\n${diagramCss}\n</style>\n`;
  return { vanilla, html, react, solid, vue, svelte };
}
export function withDocsFigures(slug: string, html: string): { html: string; hasFigures: boolean } {
  const figures = docsFigures(slug);
  let hasFigures = false;
  const rendered = html.replace(/<!-- figure: ([a-z0-9-]+) -->/g, (_, name: string) => {
    const spec = figures[name];
    if (!spec) throw new Error(`Unknown Docs figure ${slug}/${name}`);
    if (spec.kind === 'stack') return stackFigure(spec);
    hasFigures = true;
    if (spec.kind === 'scaffold') return scaffoldFigure(name, spec);
    const code = docsFigureCode(spec);
    return `<figure class="docs-figure" data-doc-figure="${escapeHTML(name)}">${renderPlaygrounds({ id: `docs-${slug}-${name}`, slug: 'card', frameworks: FRAMEWORKS.map(f => ({ ...f, logo: frameworkLogo(f.id) })), values: [{ key: name, name: spec.label, figure: markup(spec, 'ssr'), codes: FRAMEWORKS.map(f => ({ framework: f.id, html: highlightCode(code[f.id], f.language) })) }] })}</figure>`;
  });
  return { html: rendered, hasFigures };
}
