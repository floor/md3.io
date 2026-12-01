// Named, data-backed figures in Docs. Card flow is the only layout needed so far.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderElement } from 'material/ssr';
import { FRAMEWORKS, type Framework } from '../shared/frameworks';
import { renderPlaygrounds } from '../client/components/playground/render';
import { frameworkLogo, renderStyles } from './playground-panel';
import { escapeHTML, highlightCode } from './content';

export interface LayerCard { name: string; text: string; paths: string[] }
export interface DocsFigure { kind: 'card-flow'; label: string; flow: LayerCard[]; aside: LayerCard }
const root = resolve(import.meta.dir, '../..');
const arrow = readFileSync(resolve(root, 'icons/arrow_downward.svg'), 'utf8').replace('<svg ', '<svg focusable="false" ');
const diagramCss = `
.docs-layer-diagram { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 24px; width: 100%; min-width: 0; }
.docs-layer-diagram .docs-layer-flow { display: grid; gap: 12px; list-style: none; margin: 0; padding: 0; min-width: 0; }
.docs-layer-flow .docs-layer-step { display: grid; gap: 12px; min-width: 0; margin: 0; padding: 0; }
.docs-layer-card { display: grid; min-width: 0; }
.docs-layer-copy { display: grid; gap: 8px; min-width: 0; }
.docs-layer-copy p { margin: 0; font: inherit; color: inherit; }
.docs-layer-paths { display: grid; gap: 4px; }
.docs-layer-copy .docs-layer-paths code { font-size: inherit; color: inherit; padding: 0; background: transparent; white-space: normal; overflow-wrap: anywhere; }
.docs-layer-arrow { display: grid; place-items: center; color: var(--mtrl-sys-color-on-surface-variant); }
.docs-layer-arrow svg { width: 24px; height: 24px; fill: currentColor; }
@media (max-width: 599px) { .docs-layer-diagram { grid-template-columns: minmax(0, 1fr); } }
`;
export const docsFigureCss = `.docs-figure { margin: 24px 0; min-width: 0; }
.docs-figure .playground { display: block; padding: 48px 24px; background: var(--mtrl-sys-color-surface-container-low); }
${diagramCss}
@media (max-width: 599px) { .docs-figure .playground { padding: 44px 12px; } }`;
export function docsFigures(slug: string): Record<string, DocsFigure> {
  if (!/^[a-z-]+$/.test(slug)) return {};
  const file=resolve(root, 'data/docs', `${slug}.json`);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
}
const body = (card: LayerCard) => `<div class="docs-layer-copy"><p>${escapeHTML(card.text)}</p><div class="docs-layer-paths">${card.paths.map(path=>`<code>${escapeHTML(path)}</code>`).join('')}</div></div>`;
/** The same public attributes and slotted content feed SSR and every code rendering. */
function markup(spec: DocsFigure, framework: Framework | 'ssr'): string {
  if (spec.kind !== 'card-flow') throw new Error(`Unknown Docs figure kind: ${spec.kind}`);
  const jsx=framework==='react'||framework==='solid';
  const tag=framework==='ssr'||framework==='html'||framework==='vanilla'?'m-card':framework==='vue'?'MCard':'Card';
  const cls=framework==='react'?'className':'class';
  const card=(value:LayerCard)=>framework==='ssr'
    ? renderElement('m-card',{variant:'filled',headline:value.name,class:'docs-layer-card'},body(value),renderStyles)
    : `<${tag} ${cls}="docs-layer-card" variant="filled" headline="${escapeHTML(value.name)}">${body(value).replaceAll('class=',`${cls}=`)}</${tag}>`;
  const inner=`<div class="docs-layer-diagram" role="group" aria-label="${escapeHTML(spec.label)}"><ol class="docs-layer-flow">${spec.flow.map((value,i)=>`<li class="docs-layer-step">${card(value)}${i<spec.flow.length-1?`<span class="docs-layer-arrow" aria-hidden="true">${arrow}</span>`:''}</li>`).join('')}</ol>${card(spec.aside)}</div>`;
  return jsx?inner.replaceAll('class=',`${cls}=`).replaceAll('focusable="false"','focusable="false"'):inner;
}
export function docsFigureCode(spec: DocsFigure): Record<Framework,string> {
  const styles=diagramCss;
  const literal=(text:string)=>'`'+text.replaceAll('\\','\\\\').replaceAll('`','\\`').replaceAll('${','\\${')+'`';
  const html=`<style>${styles}</style>\n${markup(spec,'html')}\n<script type="module">\nimport 'material/styles/base-elements';\nimport 'material/elements/css/card';\nimport { defineCard } from 'material/elements';\ndefineCard();\n</script>\n`;
  const vanilla=`import 'material/styles/base-elements';\nimport 'material/elements/css/card';\nimport { defineCard } from 'material/elements';\n\ndefineCard();\nconst figure = document.createElement('div');\nfigure.innerHTML = ${literal(`<style>${styles}</style>\n${markup(spec,'vanilla').replaceAll('><','>\n<')}`)};\ndocument.body.append(figure);\n`;
  const react=`import 'material/styles/base-elements';\nimport { Card } from 'material/react';\n\nconst styles = ${literal(styles)};\n\nexport function Example() {\n  return <><style>{styles}</style>${markup(spec,'react')}</>;\n}\n`;
  const solid=`import 'material/styles/base-elements';\nimport { Card } from 'material/solid';\n\nconst styles = ${literal(styles)};\n\nexport function Example() {\n  return <><style>{styles}</style>${markup(spec,'solid')}</>;\n}\n`;
  const vue=`<script setup>\nimport 'material/styles/base-elements';\nimport { Card as MCard } from 'material/vue';\n</script>\n<template>\n${markup(spec,'vue')}\n</template>\n<style>\n${styles}\n</style>\n`;
  const svelteCss=styles.replace(/^([^@\s][^{\n]*?)\s*\{/gm,(_,selectors:string)=>selectors.split(',').map(s=>`:global(${s.trim()})`).join(', ')+' {').replace(/(\{\s*)(\.docs-[^{]+)\{/g,(_,open,selector)=>open+`:global(${selector.trim()}) {`);
  const svelte=`<script>\nimport 'material/styles/base-elements';\nimport { Card } from 'material/svelte';\n</script>\n${markup(spec,'svelte')}\n<style>\n${svelteCss}\n</style>\n`;
  return {vanilla,html,react,solid,vue,svelte};
}
export function withDocsFigures(slug: string, html: string): { html: string; hasFigures: boolean } {
  const figures=docsFigures(slug);let hasFigures=false;
  const rendered=html.replace(/<!-- figure: ([a-z0-9-]+) -->/g,(_,name:string)=>{
    const spec=figures[name];if(!spec)throw new Error(`Unknown Docs figure ${slug}/${name}`);
    hasFigures=true;const code=docsFigureCode(spec);
    return `<figure class="docs-figure" data-doc-figure="${escapeHTML(name)}">${renderPlaygrounds({id:`docs-${slug}-${name}`,slug:'card',frameworks:FRAMEWORKS.map(f=>({...f,logo:frameworkLogo(f.id)})),values:[{key:name,name:spec.label,figure:markup(spec,'ssr'),codes:FRAMEWORKS.map(f=>({framework:f.id,html:highlightCode(code[f.id],f.language)}))}]})}</figure>`;
  });
  return {html:rendered,hasFigures};
}
