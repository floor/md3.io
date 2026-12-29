// What a scene does, written for factories (data/scenes/factories): each file declares the parts it takes, by the name it
// gives each, and one function. `add-items.menu.js` is one of the versions of `add-items`, for the scenes with its parts.
//
//   export const parts = { menu: 'm-fab-menu', kinds: 'm-fab-menu@items', pages: '[data-page]*', saved: 'm-badge?' };
//
// A part is the first element the selector names (`m-side-sheet, m-bottom-sheet`: either). `@option` is one of its component's
// options, or the list an element's `data-option` holds, by a name of its own; `@element` a component's element; `*` is all of
// them, in an array; `?` may be missing. A part named `app` is the scene's own element.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Element } from '../authored-html';
import { attr } from './recipes';

const DIR = resolve(import.meta.dir, '../../../data/scenes/factories');
export interface Part { name: string; selector: string; option?: string; every: boolean; optional: boolean }
export interface Script { parts: Part[]; name: string; code: string }

let scripts: Map<string, Script[]> | undefined;
/** The versions of a script, by the elements' script they stand for. */
export const factoryScripts = () => scripts ??= readdirSync(DIR).filter(file => file.endsWith('.js')).sort().reduce((map, file) => {
  const source = readFileSync(resolve(DIR, file), 'utf8').trim();
  const [declared = '', body = ''] = /export const parts = (\{[\s\S]*?\n?\});\n+/.exec(source) ?? [];
  const parts = [...body.matchAll(/(\w+): '([^']+)'/g)].map(([, name, text]): Part => {
    const [, selector, option, mark] = /^(.+?)(?:@(\w+))?([*?]?)$/.exec(text!)!;
    return { name: name!, selector: selector!, ...(option ? { option } : {}), every: mark === '*', optional: mark === '?' };
  });
  const key = file.split('.')[0]!;
  return map.set(key, [...map.get(key) ?? [], { parts, name: /^export function (\w+)\(/m.exec(source)![1]!, code: source.replace(declared, '').replace(/^export /gm, '') }]);
}, new Map<string, Script[]>());

const one = (element: Element, selector: string) => {
  const [read, tag, classes = '', attributes = ''] = /^([\w-]*)((?:\.[\w-]+)*)((?:\[[^\]]+\])*)$/.exec(selector) ?? [];
  if (!read) throw new Error(`data/scenes/factories: no such selector, ${selector}`);
  return (!tag || element.tag === tag) && classes.split('.').filter(Boolean).every(name => (attr(element, 'class') ?? '').split(' ').includes(name))
    && [...attributes.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([, name, value]) => { const has = attr(element, name!); return has !== undefined && (value === undefined || has === value); });
};
/** Whether an element, with what it stands in, is the one a selector names: `[data-chat] m-app-bar`. */
export const matches = (element: Element, around: readonly Element[], selector: string): boolean => {
  if (selector.includes(', ')) return selector.split(', ').some(either => matches(element, around, either));
  const steps = selector.split(/ +(?=(?:[^"]*"[^"]*")*[^"]*$)/), own = steps.pop()!;
  let at = around.length - 1;
  return one(element, own) && steps.reverse().every(step => { while (at >= 0 && !one(around[at]!, step)) at--; return at-- >= 0; });
};
