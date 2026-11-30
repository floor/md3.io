import {expect,test} from 'bun:test';
import {createHash} from 'node:crypto';
import fixture from './fixtures/theme-samples-1b30ec9.json';
import {componentCode,initialComponentState,elementConfig,type ComponentSlug} from '../src/shared/components';
import {frameworkCode,FRAMEWORKS} from '../src/shared/frameworks';
import {elementMeta} from '../src/server/elements-meta';
import {PLAYGROUND_PAGES} from '../src/server/component-properties';
import {handleRequest} from '../server';
const hash=(code:string)=>createHash('sha256').update(code).digest('hex');
test('all 36 default full examples match 1b30ec9 byte for byte, six frameworks and both modes',()=>{
 let count=0;
 for(const slug of PLAYGROUND_PAGES)for(const mode of ['light','dark'] as const){
  const state={...initialComponentState(slug),theme:'baseline',mode};
  for(const {id} of FRAMEWORKS){const meta=elementMeta(slug); if(id!=='vanilla'&&!meta)continue;
   const code=id==='vanilla'?componentCode(slug,state):frameworkCode(id,meta!,elementConfig(slug,state),{theme:'baseline',mode});
   const key=`${slug}/${mode}/${id}` as keyof typeof fixture.full;
   expect(hash(code),key).toBe(fixture.full[key]);count++;
  }
 }
 expect(count).toBe(432);
});
test('all served property figure samples match 1b30ec9 byte for byte',async()=>{
 let count=0;
 for(const slug of PLAYGROUND_PAGES){
  const html=await(await handleRequest(new Request('http://localhost/components/'+slug+'/'))).text();
  const actual=[...html.matchAll(/<pre\b([^>]*\bdata-framework="([^"]+)"[^>]*)>([\s\S]*?)<\/pre>/g)].map(m=>({framework:m[2]!,hash:hash(m[3]!)}));
  expect(actual,slug).toEqual(fixture.figures[slug as keyof typeof fixture.figures].map(({framework,hash})=>({framework,hash}))); count+=actual.length;
 }
 expect(count).toBe(1494);
});
