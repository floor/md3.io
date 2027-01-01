// What the examples show, from its source (the owner, 2026-12-31: "the data should be linked from source, not in the
// example"): a file of assets/playground, which the server draws from, the page's scripts read, the examples' code imports
// (`import messages from './mail.json'`) and the reader downloads. A module (src/server/modules) writes one row; `drawn`
// makes one for each entry, and `written` leaves it once, in an <x-each>, which each framework's code writes in its own way
// (authored-html.ts, tree-code.ts, factory-code).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Element } from './authored-html';

const FILES = resolve(import.meta.dir, '../../assets/playground');
/** A source: its file, the name the code gives it, and the name of one of its entries. */
export interface Source<T> { file: string; name: string; one: string; entries: readonly T[] }
const source = <T>(file: string, name: string, one: string): Source<T> => ({ file, name, one, entries: JSON.parse(readFileSync(resolve(FILES, `${file}.json`), 'utf8')) as T[] });

export interface Message { id: string; from: string; subject: string; time: string; body: string[] }
export interface Line { text: string; image?: string; mine?: boolean }
export interface Conversation { id: string; name: string; time: string; lines: Line[]; replies: string[]; photo: Line; place: Line; file: Line }
export interface Album { id: string; title: string; artist: string; year: number; cover: string; songs: { title: string; length: number }[] }
export const MAIL = source<Message>('mail', 'messages', 'message');
export const CHAT = source<Conversation>('chat', 'conversations', 'person');
export const MUSIC = source<Album>('music', 'albums', 'album');
/** A step of the walk: its words, and how far along the way it begins, from 0 to 1. */
export interface Step { id: string; title: string; text: string; note: string; at: number }
export const WALK = source<Step>('walk', 'steps', 'step');

/** A field of the row's entry, by its path (`from`, `lines.at(-1).text`). */
export type Field = (path: string) => string;
/** Rows from a source: every one drawn, or one for the code to repeat. */
export type Rows = <T>(source: Source<T>, row: (field: Field) => string) => string;
export const drawn: Rows = ({ one, entries }, row) => entries.map(entry => row(path => String(new Function(one, `return ${one}.${path}`)(entry)))).join('');
export const written: Rows = ({ name, one }, row) => `<x-each of="${name}" as="${one}">${row(path => `⟦${one}.${path}⟧`)}</x-each>`;

// ---- In the code ----

const FIELD = /⟦([^⟧]*)⟧/g;
export const isField = (text: string) => text.includes('⟦');
/** A value with fields in it, as JavaScript. */
export const expression = (text: string) => /^⟦([^⟧]*)⟧$/.exec(text)?.[1] ?? `\`${text.replace(/[`\\]|\$\{/g, '\\$&').replace(FIELD, '${$1}')}\``;

export const isEach = (node: Element | string): node is Element & { tag: 'x-each' } => typeof node !== 'string' && node.tag === 'x-each';
/** What an <x-each> repeats: over which list, by which name, and the one row. */
export const eachOf = (element: Element) => {
  const [of, as] = ['of', 'as'].map(name => element.attrs.find(([key]) => key === name)![1]!), row = element.children.find((child): child is Element => typeof child !== 'string')!;
  return { of: of!, as: as!, row };
};

/** The line that imports a source, by the name the code gives it, with where the reader finds the file. */
export const importOf = (name: string, file: string) => {
  if (!existsSync(resolve(FILES, `${file}.json`))) throw new Error(`No data in assets/playground/${file}.json`);
  return `import ${name} from './${file}.json'; // https://md3.io/assets/playground/${file}.json`;
};
const SOURCES = [MAIL, CHAT, MUSIC, WALK];
/** The imports of a scene's data: what its script reads (data/scenes), and what its markup repeats. */
export const importsOf = (markup: string, scripts: readonly string[]): string[] => [...new Set([
  ...scripts.flatMap(script => [...script.matchAll(/^import (\w+) from '[^']*\/assets\/playground\/([\w-]+)\.json';$/gm)].map(([, name, file]) => importOf(name!, file!))),
  ...[...markup.matchAll(/<x-each of="(\w+)"/g)].map(([, name]) => importOf(name!, SOURCES.find(one => one.name === name)!.file)),
])];
/** A script without the import of its data, which the code has with its others. */
export const withoutImports = (script: string) => script.replace(/^import .* from '[^']*\.json';\n+/gm, '');
