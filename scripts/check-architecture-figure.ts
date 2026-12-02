import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { handleRequest } from '../server';
import { docsFigures, docsFigureCode } from '../src/server/docs-figures';
import { FRAMEWORKS } from '../src/shared/frameworks';
const out='analysis/architecture-figure';await mkdir(out,{recursive:true});
const spec=docsFigures('architecture').layers!;
const names=[...spec.flow,spec.aside].map(card=>card.name);
const server=Bun.serve({port:0,hostname:'127.0.0.1',fetch:handleRequest});
const base=server.url.href.replace(/\/$/,'');
const browser=await chromium.launch();
const allErrors:string[]=[];
try {
 for(const width of [1440,390])for(const mode of ['light','dark'])for(const theme of ['baseline','monochrome']){
  const context=await browser.newContext({viewport:{width,height:1000},colorScheme:mode as 'light'|'dark',reducedMotion:'reduce'});
  try {
   await context.addInitScript(({theme,mode})=>{
    localStorage.setItem('md3-preview-appearance',JSON.stringify({theme,mode}));localStorage.setItem('md3-site-mode',mode);
    const state=window as any;state.__architectureFrames=[];
    const measure=()=>{const figure=document.querySelector<HTMLElement>('[data-doc-figure]');const diagram=figure?.querySelector<HTMLElement>('m-scaffold');if(!figure||!diagram||getComputedStyle(diagram).visibility==='hidden'||!diagram.getClientRects().length)return null;const f=figure.getBoundingClientRect();return{width:f.width,height:f.height,cards:[...figure.querySelectorAll('m-card')].map(card=>{const r=card.getBoundingClientRect();return{x:r.x-f.x,y:r.y-f.y,width:r.width,height:r.height};}),defined:!!customElements.get('m-card')&&!!customElements.get('m-scaffold')};};
    const sample=()=>{const value=measure();if(value)state.__architectureFrames.push(value);if(state.__architectureFrames.length<5)requestAnimationFrame(sample);};requestAnimationFrame(sample);
   },{theme,mode});
   const page=await context.newPage();page.on('pageerror',error=>allErrors.push(error.message));
   await page.route(/\/dist\/.*\.js(?:\?|$)/,async route=>{await new Promise(resolve=>setTimeout(resolve,1800));await route.continue().catch(()=>{});});
   await page.goto(base+'/develop/architecture/',{waitUntil:'commit'});
   await page.waitForFunction(()=>(window as any).__architectureFrames.length>=5);
   const early=await page.evaluate(()=>(window as any).__architectureFrames as {width:number;height:number;cards:{x:number;y:number;width:number;height:number}[];defined:boolean}[]);
   assert(early.some(frame=>!frame.defined),'server-rendered figure is painted before deferred definitions');
   await page.waitForLoadState('load');await page.waitForFunction(()=>!!customElements.get('m-card')&&!!customElements.get('m-scaffold')&&document.querySelector('.playground')?.hasAttribute('data-playground-fitted'));await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(1000);
   const figure=page.locator('[data-doc-figure="layers"]');const block=figure.locator('.playground');
   assert.deepEqual(await figure.locator('m-card').evaluateAll(cards=>cards.map(card=>card.getAttribute('headline'))),names);
   const layout=await figure.evaluate(figure=>{const f=figure.getBoundingClientRect();const cards=[...figure.querySelectorAll('m-card')];const flow=figure.querySelector('.docs-flow')!.getBoundingClientRect();return{width:f.width,height:f.height,scroll:document.documentElement.scrollWidth,viewport:innerWidth,cardRects:cards.map(card=>{const r=card.getBoundingClientRect();return{x:r.x-f.x,y:r.y-f.y,width:r.width,height:r.height};}),flow:{x:flow.x-f.x,y:flow.y-f.y,width:flow.width,height:flow.height},surfaces:cards.map(card=>{const r=card.shadowRoot!.querySelector('.mtrl-card')!.getBoundingClientRect();return{width:r.width,height:r.height};})};});
   assert(layout.scroll<=layout.viewport+1,`${width}/${theme}/${mode}: no sideways page scroll`);
   for(const frame of early){assert(Math.abs(frame.width-layout.width)<=1&&Math.abs(frame.height-layout.height)<=1,`${width}/${theme}/${mode}: stable figure size`);for(let i=0;i<5;i++)for(const key of ['x','y','width','height'] as const)assert(Math.abs(frame.cards[i]![key]-layout.cardRects[i]![key])<=1,`${width}/${theme}/${mode}/${names[i]}: stable ${key}`);}
   for(let i=1;i<4;i++)assert(layout.cardRects[i]!.y>layout.cardRects[i-1]!.y,'flow remains top to bottom');
   const styles=layout.cardRects[4]!;
   const beside=styles.x>=layout.cardRects[0]!.x+layout.cardRects[0]!.width;
   if(width===390||!beside){assert(!beside,'single column');assert(styles.y>=layout.cardRects[3]!.y+layout.cardRects[3]!.height,'Styles is last in one column');for(const card of layout.cardRects)assert(Math.abs(card.x-layout.cardRects[0]!.x)<=1,'single column');}
   else{assert(styles.x>=layout.cardRects[0]!.x+layout.cardRects[0]!.width,'Styles stands beside the flow');assert(Math.abs(layout.surfaces[4]!.height-layout.flow.height)<=1,'native Styles card is as tall as the whole flow');}
   for(const card of layout.cardRects)assert(card.width>0&&card.height>0&&card.x>=-1&&card.x+card.width<=layout.width+1,'every card stays within the figure');
   const ax=await figure.ariaSnapshot();let at=-1;for(const name of names){const next=ax.indexOf(name,at+1);assert(next>at,`accessible order ${name}`);at=next;}
   const before=await figure.locator('m-card').first().evaluate(card=>getComputedStyle(card.shadowRoot!.querySelector('.mtrl-card')!).backgroundColor);
   await block.getByRole('button',{name:`Show this block in ${mode==='light'?'dark':'light'} mode`,exact:true}).click();await page.waitForTimeout(1000);
   const after=await figure.locator('m-card').first().evaluate(card=>getComputedStyle(card.shadowRoot!.querySelector('.mtrl-card')!).backgroundColor);assert.notEqual(after,before,'other-mode control changes the actual card colors');
   await block.getByRole('button',{name:`Show this block in ${mode} mode`,exact:true}).click();await page.waitForTimeout(500);
   await block.getByRole('button',{name:'Show the code',exact:true}).click();
   for(const framework of FRAMEWORKS){await page.evaluate(id=>{document.documentElement.dataset.framework=id;},framework.id);await page.waitForTimeout(100);assert.equal(await block.locator(`pre[data-framework="${framework.id}"]`).textContent(),docsFigureCode(spec)[framework.id],`${framework.id}: code matches the data-backed rendering`);}
   await block.getByRole('button',{name:/Show the (preview|component)|Hide the code|Close the code/}).click();
   await page.waitForTimeout(500);await block.hover();
   await figure.screenshot({path:`${out}/${theme}-${mode}-${width}.png`});
   console.log(`PASS ${theme}/${mode}/${width}: SSR before scripts, no shift/overflow, five cards, correct layout/order, mode and six code panels.`);
  }finally{await context.close();}
 }
 const noScripts=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:1000}});
 try{const p=await noScripts.newPage();await p.goto(base+'/develop/architecture/');const f=p.locator('[data-doc-figure]');assert.equal(await f.locator('m-card').count(),5);for(const card of [...spec.flow,spec.aside]){await f.getByText(card.text,{exact:true}).waitFor({state:'visible'});for(const path of card.paths)await f.getByText(path,{exact:true}).waitFor({state:'visible'});}assert(await f.locator('m-card').first().isVisible(),'no-script cards remain visible');console.log('PASS scripts disabled: all five cards and all layer words/imports visible.');}finally{await noScripts.close();}
 const requests:Record<string,{url:string;raw:number;gzip:number}[]>={};
 for(const slug of ['architecture','theming']){
  const c=await browser.newContext();const p=await c.newPage();const bodies:{url:string;raw:number;gzip:number}[]=[];const pending:Promise<void>[]=[];
  p.on('response',response=>{if(/\.(?:js|css|woff2)$/.test(new URL(response.url()).pathname))pending.push((async()=>{try{const data=await response.body();bodies.push({url:new URL(response.url()).pathname,raw:data.length,gzip:gzipSync(data).length});}catch{}})());});
  await p.goto(`${base}/${slug==='theming'?'styles':'develop'}/${slug}/`);if(slug==='architecture')await p.waitForFunction(()=>!!customElements.get('m-card')&&!!customElements.get('m-scaffold'));await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(1000);await Promise.all(pending);requests[slug]=bodies;await c.close();
 }
 const additional=requests.architecture!.filter(asset=>!requests.theming!.some(other=>other.url===asset.url));
 assert(!requests.theming!.some(asset=>/docs-figures|catalog\./.test(asset.url)),'Theming requests no figure assets');
 const markup=await (await fetch(base+'/develop/architecture/')).text();const fragment=/<figure class="docs-figure"[\s\S]*?<\/figure>/.exec(markup)![0];
 console.log('Architecture added asset bodies:',JSON.stringify(additional));console.log(`Architecture-only requested assets: ${additional.length}, ${additional.reduce((n,a)=>n+a.raw,0)}B raw / ${additional.reduce((n,a)=>n+a.gzip,0)}B gzip. Figure HTML: ${Buffer.byteLength(fragment)}B raw / ${gzipSync(fragment).length}B gzip. Theming: zero figure assets.`);
 await Bun.write(`${out}/costs.json`,JSON.stringify({additional,requests,figureHtml:{raw:Buffer.byteLength(fragment),gzip:gzipSync(fragment).length}},null,2));
 assert.deepEqual(allErrors,[],'no page errors');
}finally{await browser.close();server.stop(true);}
console.log('Architecture figure: eight captures and all checks passed.');
