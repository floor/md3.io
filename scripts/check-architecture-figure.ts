// The Architecture page's layer stack (src/server/docs-figures.ts, stackFigure) in a browser: in light and dark,
// Baseline and Monochrome, wide and on a phone, before scripts and without them.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { handleRequest } from '../server';
import { docsFigures } from '../src/server/docs-figures';
const out='analysis/architecture-figure';await mkdir(out,{recursive:true});
const spec=docsFigures('architecture').layers!;
assert.equal(spec.kind,'stack');
const server=Bun.serve({port:0,hostname:'127.0.0.1',fetch:handleRequest});
const base=server.url.href.replace(/\/$/,'');
const browser=await chromium.launch();
const allErrors:string[]=[];
type Box={x:number;y:number;width:number;height:number};
const measure=()=>{
 const figure=document.querySelector<HTMLElement>('figure.layer-stack')!;const f=figure.getBoundingClientRect();
 const box=(el:Element)=>{const r=el.getBoundingClientRect();return{x:r.x-f.x,y:r.y-f.y,width:r.width,height:r.height};};
 const layers=[...figure.querySelectorAll('.layer-stack__layer')];const aside=figure.querySelector('.layer-stack__aside')!;
 return{width:f.width,scroll:document.documentElement.scrollWidth,viewport:innerWidth,layers:layers.map(box),aside:box(aside),flow:box(figure.querySelector('.layer-stack__flow')!),
  colors:layers.map(l=>getComputedStyle(l).backgroundColor),names:[...figure.querySelectorAll('.layer-stack__name')].map(n=>n.textContent)};
};
try {
 for(const width of [1440,390])for(const mode of ['light','dark'])for(const theme of ['baseline','monochrome']){
  const context=await browser.newContext({viewport:{width,height:1000},colorScheme:mode as 'light'|'dark',reducedMotion:'reduce'});
  try {
   await context.addInitScript(({theme,mode})=>{localStorage.setItem('md3-preview-appearance',JSON.stringify({theme,mode}));localStorage.setItem('md3-site-mode',mode);},{theme,mode});
   const page=await context.newPage();page.on('pageerror',error=>allErrors.push(error.message));
   // Scripts held back: the diagram is plain markup and CSS, so its first frame is its last.
   await page.route(/\/dist\/.*\.js(?:\?|$)/,async route=>{await new Promise(resolve=>setTimeout(resolve,1800));await route.continue().catch(()=>{});});
   await page.goto(base+'/core/architecture/',{waitUntil:'domcontentloaded'});
   const early=await page.evaluate(measure);
   await page.waitForLoadState('load');await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(800);
   const layout=await page.evaluate(measure);
   assert.deepEqual(layout.names,[...spec.flow,spec.aside].map(card=>card.name),'layers in reading order, styles last');
   assert(layout.scroll<=layout.viewport+1,`${width}/${theme}/${mode}: no sideways page scroll`);
   for(let i=1;i<4;i++)assert(layout.layers[i]!.y>=layout.layers[i-1]!.y+layout.layers[i-1]!.height,`${width}: flow remains top to bottom`);
   for(const [a,b] of early.layers.map((box,i)=>[box,layout.layers[i]!] as [Box,Box]))assert(Math.abs(a.width-b.width)<=1&&Math.abs(a.x-b.x)<=1,`${width}/${theme}/${mode}: no shift once scripts run`);
   assert.equal(new Set(layout.colors).size,4,`${width}/${theme}/${mode}: each layer a step of its own`);
   const beside=layout.aside.x>=layout.flow.x+layout.flow.width;
   if(width===390){assert(!beside,'single column on a phone');assert(layout.aside.y>=layout.flow.y+layout.flow.height,'styles last in one column');}
   else{assert(beside,'styles stand beside the flow');assert(Math.abs(layout.aside.height-layout.flow.height)<=1,'styles as tall as the whole flow');}
   for(const box of [...layout.layers,layout.aside])assert(box.width>0&&box.height>0&&box.x>=-1&&box.x+box.width<=layout.width+1,'every layer stays within the figure');
   await page.locator('figure.layer-stack').screenshot({path:`${out}/${theme}-${mode}-${width}.png`});
   console.log(`PASS ${theme}/${mode}/${width}: no shift or overflow, four layers in order and in steps, styles ${width===390?'below':'beside'}.`);
  }finally{await context.close();}
 }
 const noScripts=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:1000}});
 try{const p=await noScripts.newPage();await p.goto(base+'/core/architecture/');const f=p.locator('figure.layer-stack');for(const card of [...spec.flow,spec.aside]){await f.getByText(card.text,{exact:true}).waitFor({state:'visible'});for(const path of card.paths)await f.getByText(path,{exact:true}).waitFor({state:'visible'});}console.log('PASS scripts disabled: every layer word and import visible.');}finally{await noScripts.close();}
 for(const slug of ['core/architecture','styles/custom-properties']){
  const c=await browser.newContext();const p=await c.newPage();const urls:string[]=[];p.on('request',request=>urls.push(new URL(request.url()).pathname));
  await p.goto(`${base}/${slug}/`);await p.waitForLoadState('load');await c.close();
  assert(!urls.some(url=>/docs-figures|\/dist\/catalog\./.test(url)),`${slug}: no figure stylesheet, no catalog`);
 }
 assert.deepEqual(allErrors,[],'no page errors');
}finally{await browser.close();server.stop(true);}
console.log('Architecture figure: eight captures and all checks passed.');
