// The JavaScript code's edits, read as data and applied to the preview (src/client/playground/
// factory-edit.ts): the code the Overview payloads serve, its factory calls as the element markup the Web
// Components code is generated from, and what the reader refuses. Nothing is ever evaluated.
import { describe, expect, test } from 'bun:test';
import { exampleCode } from '../src/server/example-block';
import { codeSet } from '../src/server/code-set';
import { nameIcons } from '../src/shared/icon-code';
import { elementMeta } from '../src/server/elements-meta';
import { components } from '../src/shared/components';
import { symbols } from '../src/shared/icons';
import { factoryMarkup, type FactoryCode } from '../src/client/playground/factory-edit';
import type { ElementMeta } from '../src/shared/frameworks';
import { handleRequest } from '../server';

/** The Slider "Inset icon" set, as the Overview payload serves it: two factory calls, icons imported. */
const setVanilla = nameIcons(codeSet([
  { label: 'volume', code: exampleCode({ slug: 'slider', handlers: [], actions: [], config: {
    min: 0, max: 100, value: 60, ariaLabel: 'Volume', size: 'M', insetIcon: symbols.volumeUp, insetIconAtMin: symbols.volumeOff,
  } }).code },
  { label: 'brightness', code: exampleCode({ slug: 'slider', handlers: [], actions: [], config: {
    min: 0, max: 100, value: 70, ariaLabel: 'Brightness', size: 'L', insetIcon: symbols.lightMode,
  } }).code },
]).vanilla!);

/** The factories' element specs, as the payload carries them (registerPlaygroundCode). */
const metas: Record<string, ElementMeta> = {};
for (const [, factory] of setVanilla.matchAll(/\b(create[A-Z]\w*)\s*\(/g)) {
  const slug = (Object.entries(components) as [string, { factory: string }][]).find(([, component]) => component.factory === factory);
  const meta = slug ? elementMeta(slug[0]) : null;
  if (meta) metas[factory!] = meta;
}

const read = (code: string): FactoryCode => factoryMarkup(code, metas);

describe('the JavaScript code read as data', () => {
  test('the set serves two calls, their markup the Web Components element with its icons', () => {
    const served = read(setVanilla);
    if ('reason' in served) throw new Error(served.reason);
    expect(served.calls).toBe(2);
    expect(served.markup).toContain('<m-slider ');
    // The icons the script sets are attributes of the element, as the figure carries them.
    expect(served.markup).toContain('inset-icon="&lt;svg');
    expect(served.markup.match(/<m-slider\b/g)).toHaveLength(2);
    expect(setVanilla).toContain("import volumeUpIcon from './icons/volume_up.svg?raw';");
  });

  test('an edited value applies: the same markup with only that attribute changed', () => {
    const served = read(setVanilla);
    const edited = read(setVanilla.replace('value: 60', 'value: 20'));
    if ('reason' in served || 'reason' in edited) throw new Error('refused');
    expect(edited.calls).toBe(served.calls);
    expect(edited.markup.replace('value="20"', 'value="60"')).toBe(served.markup);
    expect(edited.markup).toContain('value="20"');
  });

  test('an icon swap through an imported name applies', () => {
    const served = read(setVanilla);
    const swapped = read(setVanilla.replace('insetIcon: volumeUpIcon,', 'insetIcon: volumeOffIcon,'));
    if ('reason' in served || 'reason' in swapped) throw new Error('refused');
    const first = (markup: string) => markup.split('\n')[0]!;
    expect(first(swapped.markup)).not.toBe(first(served.markup));
    expect(first(swapped.markup).replace(/inset-icon="[^"]*"/, 'x')).toBe(first(served.markup).replace(/inset-icon="[^"]*"/, 'x'));
  });

  test('unchanged code reads the same: a no-op', () => {
    expect(read(setVanilla)).toEqual(read(setVanilla));
  });

  test('a function value is refused with the message, and nothing executes', () => {
    const refused = read(setVanilla.replace('value: 60', 'value: (globalThis.md3EditExecuted = 1)'));
    expect(refused).toEqual({ reason: 'a function value' });
    expect((globalThis as Record<string, unknown>).md3EditExecuted).toBeUndefined();
  });

  test('what the reader cannot take refuses: an unknown identifier, a template literal with ${}, a member value, a computed value', () => {
    expect(read(setVanilla.replace("size: 'M'", 'size: mysteryIcon'))).toEqual({ reason: 'an unknown identifier (mysteryIcon)' });
    expect(read(setVanilla.replace("ariaLabel: 'Volume'", 'ariaLabel: `Vol${ume}`'))).toEqual({ reason: 'a template literal with ${…}' });
    expect(read(setVanilla.replace('value: 60', 'value: volumeSlider.max'))).toEqual({ reason: 'a member value (volumeSlider.max)' });
    // The dialog's hero code builds its options with a map: a computed value, however plain the rest is.
    expect(read(setVanilla.replace('min: 0,', "options: ['None', 'Bright'].map(label => ({ label })),\n  min: 0,"))).toEqual({ reason: 'a computed value' });
  });

  test('a code with no factory call to apply refuses, and one an unknown factory names', () => {
    expect(read('const styles = `…`;\ndocument.body.append();')).toEqual({ reason: 'no createX({ … }) call to apply' });
    expect(read(setVanilla.replaceAll('createSlider(', 'createMystery('))).toEqual({ reason: 'an unsupported factory (createMystery)' });
  });

  test('the Overview code payload carries the factories the JavaScript code names', async () => {
    const overview = await handleRequest(new Request('http://localhost/components/slider/'));
    const html = await overview.text();
    const url = [...html.matchAll(/data-code-url="([^"]+)"/g)].map(match => match[1]!).find(href => href.includes('icon-set-code'));
    expect(url).toBeDefined();
    const payload = await (await handleRequest(new Request(`http://localhost${url}`))).json() as { metas?: Record<string, ElementMeta> };
    expect(payload.metas && 'createSlider' in payload.metas).toBe(true);
  });

  test('a group of fields reads with its fields inside it, as the Web Components code has them, and takes their edits', async () => {
    const page = await (await handleRequest(new Request('http://localhost/components/text-field/'))).text();
    const urls = [...page.matchAll(/data-code-url="([^"]+)"/g)].map(match => match[1]!).filter(href => href.includes('property-connected-'));
    expect(urls.length).toBe(3);
    const entities: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#x27;': "'", '&amp;': '&' };
    for (const url of urls) {
      const { codes, metas: specs } = await (await handleRequest(new Request(`http://localhost${url}`))).json() as { codes: { framework: string; html: string }[]; metas: Record<string, ElementMeta> };
      const text = (id: string) => codes.find(code => code.framework === id)!.html.replace(/<[^>]+>/g, '').replace(/&(?:lt|gt|quot|#x27|amp);/g, entity => entities[entity]!);
      const plain = (markup: string) => markup.replace(/>\s+</g, '><').trim();
      const served = factoryMarkup(text('vanilla'), specs);
      if ('reason' in served) throw new Error(served.reason);
      expect(plain(served.markup)).toBe(plain(text('html')));
      const label = /label: '([^']+)'/.exec(text('vanilla'))![1]!;
      const edited = factoryMarkup(text('vanilla').replace(`label: '${label}'`, "label: 'Edited'"), specs);
      expect('markup' in edited && plain(edited.markup)).toBe(plain(text('html')).replace(`label="${label}"`, 'label="Edited"'));
      // Only a list of what the code made is a group's fields: a name it did not make, or one standing alone, refuses.
      expect(factoryMarkup(text('vanilla').replace(/fields: \[(\w+)/, 'fields: [nobody'), specs)).toEqual({ reason: 'an unknown identifier (nobody)' });
      expect(factoryMarkup(text('vanilla').replace(/fields: \[(\w+)[^\]]*\]/, 'fields: $1'), specs)).toHaveProperty('reason');
    }
  });
});
