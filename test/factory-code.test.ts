// A scene's Vanilla code with every component from its factory (src/server/factory-code).
import { expect, test } from 'bun:test';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import * as material from 'material';
import { createScaffold } from 'material/components/scaffold';
import { figuresOf } from '../src/server/component-properties';
import { factoryCode } from '../src/server/factory-code';
import { factoryRules, selectorOf } from '../src/server/factory-code/rules';
import { gathered, write } from '../src/server/factory-code/values';

const SCENES = resolve(import.meta.dir, '../data/scenes');
const known = { ...material, createScaffold } as Record<string, unknown>;
const vanilla = (slug: string, at: string) => figuresOf(slug).find(figure => figure.at === at)!.codes.vanilla!;

test.each([['fab', 'hero'], ['fab', 'glance'], ['fab-menu', 'hero'], ['fab-menu', 'glance']])('%s, %s: every component comes from its factory', (slug, at) => {
  const code = vanilla(slug, at);
  // No element of material's is left, in the markup, the rules or the script.
  expect(code).not.toMatch(/<\/?m-|\bm-[a-z]+(?:::part|\s*[{,>])|::part\(/);
  const called = new Set([...code.matchAll(/(?<![.\w])(create[A-Z]\w*)\(/g)].map(match => match[1]!));
  expect(called.size).toBeGreaterThan(3);
  const imported = code.slice(0, code.indexOf("import 'material/styles'"));
  for (const name of called) { expect(typeof known[name], name).toBe('function'); expect(imported).toMatch(new RegExp(`\\b${name}\\b`)); }
  // It parses, and what its script is given has a name above it.
  expect(() => new Bun.Transpiler({ loader: 'js' }).scan(code)).not.toThrow();
  const [, given] = /^\w+\(\{ ([\w, ]+) \}\);$/m.exec(code)!;
  for (const name of given!.split(', ')) expect(code).toContain(`const ${name} = `);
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
