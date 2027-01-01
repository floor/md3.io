// A scene's Vanilla code with every component from its factory (src/server/factory-code).
import { expect, test } from 'bun:test';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import * as material from 'material';
import { createScaffold } from 'material/components/scaffold';
import { createAdaptiveNavigation } from 'material/components/scaffold/navigation';
import { createScrollField } from 'material/components/scroll-field';
import { createSegmentedButton } from 'material/components/segmented-button';
import { figuresOf } from '../src/server/component-properties';
import { factoryCode } from '../src/server/factory-code';
import { factoryRules, selectorOf } from '../src/server/factory-code/rules';
import { matches } from '../src/server/factory-code/scripts';
import { code, gathered, write } from '../src/server/factory-code/values';

const SCENES = resolve(import.meta.dir, '../data/scenes');
const known = { ...material, createAdaptiveNavigation, createScaffold, createScrollField, createSegmentedButton } as Record<string, unknown>;

/** Every example whose Vanilla code is a scene made with factories, by its page. */
const pages = new Map(readdirSync(resolve(import.meta.dir, '../data/overview')).map(file => file.replace('.json', ''))
  .map(slug => [slug, figuresOf(slug).map(figure => [figure.at, figure.codes?.vanilla ?? ''] as const).filter(([, code]) => code.includes('const app = html`'))] as const));

test('two scripts share a list: one takes the components, the other their elements', () => {
  const chats = figuresOf('badge').map(({ codes }) => codes.vanilla!).filter(code => code.includes('function openChat('));
  expect(chats.length).toBe(3);
  for (const code of chats) {
    expect(code).toMatch(/const lists = \[list, list2, list3(, list4)?\];/);
    expect(code).toContain('showPlace({ destinations, pages: lists.map(({ element }) => element) });');
    expect(code).toContain('openChat({ lists, destinations,');
  }
});

test.each([...pages].filter(([, scenes]) => scenes.length))('%s: every component of its scenes comes from its factory', (_, scenes) => {
  for (const [at, code] of scenes) {
    // No element of material's is left, in the markup, the rules or the script.
    expect(code, at).not.toMatch(/<\/?m-|\bm-[a-z]+(?:::part|\s*[{,>])|::part\(/);
    const called = new Set([...code.matchAll(/(?<![.\w]|function )(create[A-Z]\w*)\(/g)].map(match => match[1]!).filter(name => !code.includes(`function ${name}(`)));
    expect(called.size, at).toBeGreaterThan(0);
    const imported = code.slice(0, code.indexOf("import 'material/styles'"));
    for (const name of called) { expect(typeof known[name], `${at}: ${name}`).toBe('function'); expect(imported, at).toMatch(new RegExp(`\\b${name}\\b`)); }
    // It parses, each name is given once, and what a script is handed has a name above it.
    expect(() => new Bun.Transpiler({ loader: 'js' }).scan(code), at).not.toThrow();
    const names = [...code.matchAll(/^const (\w+) = /gm)].map(match => match[1]!);
    expect(names.length, at).toBe(new Set(names).size);
    for (const [, given] of code.matchAll(/^\w+\(\{ (.+) \}\);$/gm)) for (const part of given!.split(', ')) {
      const name = part.split(': ').at(-1)!.replace(/\[\d+\]$|\.map\(\(\{ element \}\) => element\)$/, '');
      if (name !== '[]') expect(names, `${at}: ${part}`).toContain(name);
    }
    // A script's data stands in it.
    expect(code, at).not.toMatch(/\$[A-Z]+\b/);
  }
});

test('a scene keeps its elements while a component or a script of it has no factory version', () => {
  const scene = (tag: string) => ({ nodes: [{ tag: 'div', attrs: [['class', 'app']], children: [{ tag, attrs: [], children: ['Save'] }] }] as never, css: '', iconOf: () => undefined });
  expect(factoryCode({ ...scene('m-button'), scripts: [] })).toContain("createButton({ text: 'Save' })");
  expect(factoryCode({ ...scene('m-unknown'), scripts: [] })).toBeNull();
  expect(factoryCode({ ...scene('m-button'), scripts: ['no-such-script'] })).toBeNull();
});

test('each factory script stands for one of the elements\' scripts', () => {
  for (const file of readdirSync(`${SCENES}/factories`)) expect(existsSync(`${SCENES}/${file.split('.')[0]}.js`), file).toBe(true);
});

test('several alike are one list of what differs; a switch some have on is off for the others', () => {
  const box = (label: string, checked?: true) => ({ kind: 'call' as const, factory: 'createCheckbox', element: true, options: { label, checked } });
  expect(write(gathered([box('Milk', true), box('Eggs'), box('Lemons')]))).toBe([
    '[', "  { label: 'Milk', checked: true },", "  { label: 'Eggs', checked: false },", "  { label: 'Lemons', checked: false },",
    '].map(({ label, checked }) => createCheckbox({ label, checked }).element)',
  ].join('\n'));
  // Two are written out.
  expect(write(gathered([box('Milk'), box('Eggs')]))).not.toContain('.map(');
});

test('rules name the classes the factories give', () => {
  expect(selectorOf('.library m-card::part(header-title)')).toBe('.library .mtrl-card .mtrl-card__header-title');
  expect(selectorOf('.library m-card::part(card)')).toBe('.library .mtrl-card');
  expect(selectorOf('.app > m-app-bar')).toBe('.app > .mtrl-top-app-bar');
  expect(selectorOf('div[slot="media"]')).toBe('div.media');
  expect(selectorOf('.card img[slot="media"]')).toBe('.card .mtrl-card__media-img');
  const css = '.app m-card {\n  display: block;\n  width: 100%;\n}\n@media print {\n  .gone {\n    margin: 0;\n  }\n}';
  expect(factoryRules(css, selector => !selector.includes('gone'))).toBe('.app .mtrl-card {\n  width: 100%;\n}');
});

test('a state is a class of the component; what an element alone needs is left out', () => {
  expect(selectorOf('.app m-side-sheet[open]')).toBe('.app .mtrl-side-sheet.mtrl-side-sheet--open');
  expect(selectorOf('.article > m-list:not([variant])')).toBe('.article > .mtrl-list.mtrl-list--standard');
  // The button is deeper in the bar its factory makes.
  expect(selectorOf('.app m-app-bar > m-icon-button')).toBe('.app .mtrl-top-app-bar .mtrl-icon-button');
  // The part a bar is itself.
  expect(selectorOf('.app m-app-bar::part(top-app-bar)')).toBe('.app .mtrl-top-app-bar');
  expect(selectorOf('.head m-icon-button[data-listen]::part(icon-button)')).toBe('.head .mtrl-icon-button[data-listen]');
  const all = () => true;
  expect(factoryRules('.account > :is(m-text-field-group, m-button) {\n  display: block;\n  width: 100%;\n}', all)).not.toContain('display');
  // A list is as wide as its margins leave.
  expect(factoryRules('.app m-list {\n  margin: 0 16px;\n}', all)).toBe('.app .mtrl-list {\n  margin: 0 16px;\n  width: auto;\n}');
});

test('numbers in a row are counted, and words fill their lines', () => {
  expect(write(Array.from({ length: 60 }, (_, index) => index))).toBe('Array.from({ length: 60 }, (_, index) => index)');
  expect(write(Array.from({ length: 26 }, (_, index) => index + 5))).toBe('Array.from({ length: 26 }, (_, index) => 5 + index)');
  expect(write(Array.from({ length: 40 }, (_, index) => `row ${index * 3}`)).split('\n').length).toBeLessThan(10);
});

test('what differs keeps a name of its own, whatever it is', () => {
  const album = (at: number) => ({ kind: 'markup' as const, tag: 'div', attrs: [], children: [
    { kind: 'markup' as const, tag: 'p', attrs: [], children: [`Album ${at}`] }, code(`plays[${at}].element`), code(`songs[${at}].element`), { kind: 'markup' as const, tag: 'p', attrs: [], children: [`${at} songs`] },
  ] });
  const text = write(gathered([album(0), album(1), album(2)]));
  expect(text).toContain("{ text: 'Album 1', play: plays[1].element, song: songs[1].element, pText: '1 songs' }");
  // Values are one thing a field has.
  const field = (label: string, values: number[]) => ({ kind: 'call' as const, factory: 'createScrollField', element: true, options: { label, values } });
  expect(write(gathered([field('ISO', [50, 100]), field('Shutter', [30, 60]), field('Aperture', [2, 4])]))).toContain("{ label: 'ISO', values: [50, 100] }");
});

test('a part is found by what it is and what it stands in', () => {
  const element = (tag: string, ...attrs: [string, string | null][]) => ({ tag, attrs, children: [] }) as never;
  const bar = element('m-app-bar'), button = element('m-icon-button', ['aria-label', 'Fewer people']);
  expect(matches(button, [bar], 'm-app-bar m-icon-button[aria-label="Fewer people"]')).toBe(true);
  expect(matches(button, [bar], 'm-app-bar m-icon-button[aria-label="More people"]')).toBe(false);
  expect(matches(button, [], 'm-app-bar m-icon-button')).toBe(false);
  expect(() => matches(button, [], '#button')).toThrow();
});
