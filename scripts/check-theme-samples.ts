// Actual served code, compared with samples generated from dev/specs-polish 1b30ec9.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import fixture from '../test/fixtures/theme-samples-1b30ec9.json';
import {PLAYGROUND_PAGES} from '../src/server/component-properties';
import {FRAMEWORKS} from '../src/shared/frameworks';
const server=Bun.serve({port:0,hostname:'127.0.0.1',fetch:(await import(process.env.SAMPLE_SERVER_SOURCE ?? '../server')).handleRequest});
const base=server.url.href.replace(/\/$/,'');
const hash=(code:string)=>createHash('sha256').update(code).digest('hex');
const browser=await chromium.launch();
let full=0,figures=0;
try {
 const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 const page=await context.newPage();
 for(const mode of ['light','dark'])for(const slug of PLAYGROUND_PAGES){
  if (!process.env.SAMPLE_ONLY_FIGURES) {
  await page.goto(`${base}/components/${slug}/playground/?theme=baseline&mode=${mode}`);
  await page.waitForFunction(()=>!!document.getElementById('generated-code')?.textContent);
  for(const {id} of FRAMEWORKS){
   await page.locator('m-chips.framework-chips').evaluate((host,id)=>host.dispatchEvent(new CustomEvent('change',{detail:{value:id},bubbles:true})),id);
   const code=await page.locator('#generated-code').textContent()??'';
   const key=`${slug}/${mode}/${id}` as keyof typeof fixture.full;
   assert.equal(hash(code),fixture.full[key],`served ${key}`);full++;
  }
  }
  await page.goto(`${base}/components/${slug}/?theme=baseline&mode=${mode}`);
  await page.locator('[data-playground-fitted]').first().waitFor({ state: 'attached' });
  // Wait for the page's registered feature to enter, then inspect every hidden/visible framework pre.
  await page.waitForTimeout(900);
  const samples=await page.locator('pre[data-framework]').evaluateAll(pres=>pres.map(pre=>({framework:(pre as HTMLElement).dataset.framework!,text:pre.textContent??''})));
  // A property's code changes with its page; what it never holds is a theme.
  for(const sample of samples)assert.ok(!/material\/theme|applyScheme|createSchemeByName|dataset\.theme|data-theme|Theme choice/.test(sample.text),`${slug}/${mode} ${sample.framework}: a theme in a property figure`);
  figures+=samples.length;
  console.log(`Samples ${slug}/${mode}: 6 full, ${samples.length} property figures without a theme.`);
 }
 await context.close();
 assert.equal(full,process.env.SAMPLE_ONLY_FIGURES ? 0 : 432);assert.ok(figures>2800,`${figures} figures`);
 console.log(`Default sample parity: ${full} served full examples match 1b30ec9 byte for byte, ${figures} property figures hold no theme (36 components, both modes).`);
}finally{await browser.close();server.stop(true);}
