import { describe, test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { docsFigures, docsFigureCode, withDocsFigures } from '../src/server/docs-figures';
import { handleRequest } from '../server';
import { FRAMEWORKS } from '../src/shared/frameworks';
const layers=docsFigures('architecture').layers as import('../src/server/docs-figures').DocsFigure;
describe('named Docs figures',()=>{
 test('retains the original layer words and four fully qualified adapter paths',()=>{
  expect(layers.flow.map(layer=>layer.name)).toEqual(['core','factories','elements','adapters']);
  expect(layers.flow.map(layer=>layer.text)).toEqual(['pipe, events, lifecycle, DOM, state','createButton, createMenu, …','<m-button>, <m-menu>, …','<Button>, <MButton>, …']);
  expect(layers.flow[3]!.paths).toEqual(['material/react','material/vue','material/svelte','material/solid']);
  expect(layers.aside).toEqual({name:'styles',text:'tokens, themes, one stylesheet per component',paths:['material/styles','material/themes']});
 });
 test('a layer stack drawn in the page tokens: four layers in order, the styles beside them, no playground',()=>{
  const {html,hasFigures}=withDocsFigures('architecture','<!-- figure: layers -->');
  expect(hasFigures).toBe(false);
  expect(html).toStartWith('<figure class="layer-stack" aria-label="material library layers"><ol class="layer-stack__flow">');
  expect([...html.matchAll(/<li class="layer-stack__layer" data-level="(\d)"><span class="layer-stack__name">([^<]+)<\/span>/g)].map(m=>[m[1],m[2]])).toEqual([['0','core'],['1','factories'],['2','elements'],['3','adapters']]);
  expect(html).toContain('<div class="layer-stack__aside"><span class="layer-stack__name">styles</span>');
  for(const card of [...layers.flow,layers.aside])for(const path of card.paths)expect(html).toContain(`<code>${path}</code>`);
  expect(html).toContain('&lt;m-button&gt;, &lt;m-menu&gt;, …');
  for(const absent of ['<m-scaffold','<m-card','playground','<script'])expect(html).not.toContain(absent);
 });
 test('the card-flow kind still writes the layers as a scaffold of cards in every framework',()=>{
  const codes=docsFigureCode({...layers,kind:'card-flow'});
  expect(codes.vanilla).toContain('createScaffold');expect(codes.vanilla).toContain('createCard');expect(codes.vanilla).not.toContain('innerHTML');
  expect(codes.html).toContain('<m-scaffold');expect(codes.html).toContain('<m-card');
  expect(codes.react).toContain('<Scaffold');expect(codes.react).toContain('<Card');
  expect(codes.solid).toContain('<Scaffold');expect(codes.solid).toContain('<Card');
  expect(codes.vue).toContain('<MScaffold');expect(codes.vue).toContain('<MCard');
  expect(codes.svelte).toContain('<Scaffold');expect(codes.svelte).toContain('<Card');
  for(const framework of FRAMEWORKS){
   for(const rule of ['.docs-flow { display: grid; gap: 8px; }','.docs-flow > span { text-align: center; color: var(--mtrl-sys-color-on-surface-variant); }','.docs-flow code { display: block; }'])expect(codes[framework.id]).toContain(rule);
   for(const card of [...layers.flow,layers.aside]){expect(codes[framework.id]).toContain(card.name);for(const path of card.paths)expect(codes[framework.id]).toContain(path);}
   expect(codes[framework.id]).not.toContain('shadowrootmode');
  }
 });
 test('the layer stack needs no added assets: neither page loads the figure stylesheet or the catalog',async()=>{
  for(const path of ['/core/architecture/','/core/theming/']){
   const response=await handleRequest(new Request('http://localhost'+path));expect(response.status).toBe(200);const html=await response.text();
   if(path.includes('architecture')){expect(html).toContain('<figure class="layer-stack"');expect(html).not.toContain('<code class="language-text">core');}
   expect(html).not.toContain('docs-figures');expect(html).not.toMatch(/<script[^>]+src="\/dist\/catalog(?:\.[a-f0-9]+)?\.js"/);
  }
 });
 test('the component Develop framework controls survive the figure pass',async()=>{
  const html=await(await handleRequest(new Request('http://localhost/components/slider/develop/'))).text();
  expect(html).toContain('framework-chips-row playground--material docs-frameworks');
  expect(html).not.toContain('docs-figures');
 });
 test('unknown names fail visibly rather than silently dropping a figure',()=>{
  expect(()=>withDocsFigures('architecture','<!-- figure: missing -->')).toThrow('Unknown Docs figure');
  expect(docsFigures('../architecture')).toEqual({});
  expect(readFileSync('docs/components/architecture.md','utf8')).toContain('<!-- figure: layers -->');
 });
});
