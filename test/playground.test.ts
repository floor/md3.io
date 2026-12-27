// The property block's server markup (src/client/playground/render.ts) and the dialog's
// Overview built on it (src/server/component-properties.ts).
import { describe, expect, test } from 'bun:test';
import { renderPlayground, renderPlaygrounds } from '../src/client/playground/render';
import { playgroundCodePayload, propertyOverview } from '../src/server/component-properties';

const links = { playground: '', develop: '', codeIcon: '', playIcon: '' };
const blocksOf = (html: string) => html.split('class="catalog-visual catalog-visual--').slice(1).filter(part => /^[a-z-]+ property-stage playground( playground--staged)?"/.test(part));

describe('renderPlaygrounds', () => {
  const html = renderPlaygrounds({
    id: 'property-size', slug: 'dialog', row: true, tools: { open: 'alarm' },
    frameworks: [{ id: 'vanilla', label: 'Vanilla', logo: '<svg/>' }, { id: 'react', label: 'React', logo: '<svg/>' }],
    values: [
      { key: 'small', name: 'small dialog', figure: '<figure>1</figure>', codes: [{ framework: 'vanilla', html: 'v' }, { framework: 'react', html: 'r' }] },
      { key: 'plain', name: 'plain dialog', figure: '<figure>2</figure>', tools: { mode: false } },
    ],
  });

  test('lays the blocks out in a row when asked', () => {
    expect(html.startsWith('<div class="playground-group playground-group--row">')).toBe(true);
  });

  test('starts the open button off, its label naming the value', () => {
    expect(html).toContain('playground__tool--open playground__reveal" data-icon="alarm" aria-label="Open the small dialog" disabled');
  });

  test('gives a value with code its code button, its view, and a framework menu when it has several', () => {
    const [withCode] = blocksOf(html);
    expect(withCode).toContain('aria-controls="property-size-small-code"');
    expect(withCode).toContain('<div class="playground__code" id="property-size-small-code" hidden>');
    expect(withCode).toContain('<pre class="playground__source" data-framework="vanilla">v</pre>');
    expect(withCode).toContain('<pre class="playground__source" data-framework="react" hidden>r</pre>');
    expect(withCode).toContain('playground__tool--framework');
  });

  test('leaves out what a value has not: no code button without code, no mode button when it says so', () => {
    const [, plain] = blocksOf(html);
    expect(plain).not.toContain('playground__tool--code');
    expect(plain).not.toContain('playground__tool--mode');
    expect(plain).toContain('playground__tool--open');
  });
});

describe("the dialog's Overview", () => {
  const { html } = propertyOverview('dialog', links, 'Dialog');
  const blocks = blocksOf(html);

  test('shows its ten values in blocks: Size one under the other; Variants, Dividers and Opening and closing side by side', () => {
    expect(blocks).toHaveLength(10);
    // At a glance, and Size.
    expect(html.match(/class="playground-group"/g)).toHaveLength(2);
    expect(html.match(/class="playground-group playground-group--row"/g)).toHaveLength(3);
  });

  test('gives every block a versioned code payload in the six frameworks, vanilla first', () => {
    for (const block of blocks) {
      expect(block).not.toContain('<pre class="playground__source"');
      const match = block.match(/data-code-url="\/api\/playground-code\/dialog\/([a-z0-9-]+)\.([a-f0-9]{10})\.json"/);
      expect(match).not.toBeNull();
      const payload = playgroundCodePayload('dialog', match![1]!);
      expect(payload).not.toBeNull();
      expect(payload!.hash).toBe(match![2]!);
      expect(payload!.codes.map(code => code.framework)).toEqual(['vanilla', 'html', 'react', 'vue', 'svelte', 'solid']);
    }
  });

  test("writes out the size it shows in each framework's code", () => {
    const small = blocks.find(block => block.includes('/playground-code/dialog/property-size-small-code.'))!;
    const match = small.match(/data-code-url="\/api\/playground-code\/dialog\/([a-z0-9-]+)\.([a-f0-9]{10})\.json"/)!;
    const payload = playgroundCodePayload('dialog', match[1]!)!;
    const combined = payload.codes.map(code => code.html).join('\n');
    expect(combined).toContain('size</span>: <span class="hljs-string">&#x27;small&#x27;');
    expect(combined).toContain('size</span>=<span class="hljs-string">&quot;small&quot;');
  });
});

describe('the playgrounds\' JSON (data/overview, playground/schema.ts)', () => {
  test('every file is a valid spec for its component', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const { validatePlaygroundPage } = await import('../src/client/playground/schema');
    const dir = new URL('../data/overview/', import.meta.url).pathname;
    const files = readdirSync(dir).filter(file => file.endsWith('.json'));
    const { PLAYGROUND_PAGES } = await import('../src/server/component-properties');
    expect(files.map(file => file.replace(/\.json$/, '')).sort()).toEqual([...PLAYGROUND_PAGES].sort());
    for (const file of files) {
      const spec = JSON.parse(readFileSync(dir + file, 'utf8'));
      expect(validatePlaygroundPage(spec)).toEqual([]);
      expect(spec.component).toBe(file.replace(/\.json$/, ''));
    }
  });

  test('a broken spec names what is wrong and where', async () => {
    const { validatePlaygroundPage } = await import('../src/client/playground/schema');
    const errors = validatePlaygroundPage({ component: 'x', groups: [{ key: 'k', title: 't', text: 'x', tools: { open: { icon: 'a', at: 'middle' } },
      values: [{ label: 'a' }, { label: 'a', config: 3 }] }] });
    expect(errors).toEqual([
      'groups[0].tools.open.at: "middle" is not a corner',
      'groups[0].values[1].label: a twice in the group',
      'groups[0].values[1].config: an object',
    ]);
  });
});

describe('an edit in a framework\'s code, as the element (playground/edit.ts)', () => {
  test('React, Solid, Svelte and Vue read as the Web Components code', async () => {
    const { componentMarkup } = await import('../src/client/playground/edit');
    const { exampleCode } = await import('../src/server/example-block');
    const content = '<div><p>Italian</p><div><m-button variant="filled">Book</m-button></div></div>';
    const { code } = exampleCode({ slug: 'bottom-sheet', config: { title: 'Lumen', peekHeight: 196, dragHandle: false, content }, handlers: [], actions: [] });
    const flat = (markup: string | null) => markup?.replace(/>\s+</g, '><').trim();
    // The sheet, out of the framework's script around it.
    const sheet = (markup: string) => /<m-bottom-sheet[\s\S]*<\/m-bottom-sheet>/.exec(markup)?.[0] ?? null;
    for (const framework of ['react', 'solid', 'svelte', 'vue'] as const) expect(flat(sheet(componentMarkup(code[framework]!)))).toBe(flat(sheet(code.html!)));
  });

  test('a menu and its button read as elements in every framework', async () => {
    const { componentMarkup } = await import('../src/client/playground/edit');
    const { exampleCode } = await import('../src/server/example-block');
    const { code } = exampleCode({ slug: 'menu', config: { trigger: { text: 'Edit', variant: 'tonal' }, color: 'vibrant', items: [{ id: 'a', text: 'A', shortcut: '⌘C' }, { type: 'gap' }, { id: 'b', text: 'B', hasSubmenu: true, submenu: [{ id: 'c', text: 'C' }] }] }, handlers: [], actions: [] });
    for (const framework of ['react', 'solid', 'svelte', 'vue'] as const) {
      const markup = componentMarkup(code[framework]!).replace(/\s+/g, ' ');
      expect(markup).toContain('<m-button id="menu-trigger" variant="tonal">Edit</m-button>');
      expect(markup).toContain('<m-menu color="vibrant" anchor="menu-trigger">');
      expect(markup).toContain('<m-menu-item value="a" shortcut="⌘C">A</m-menu-item> <m-menu-item gap></m-menu-item> <m-menu-item value="b"> B <m-menu-item value="c">C</m-menu-item> </m-menu-item> </m-menu>');
    }
  });

  test('a card\'s slots read as its content in Vue and Svelte', async () => {
    const { componentMarkup } = await import('../src/client/playground/edit');
    const { exampleCode } = await import('../src/server/example-block');
    const { code } = exampleCode({ slug: 'card', config: { header: { title: 'Peaks' }, buttons: [{ text: 'Save', variant: 'tonal' }] }, handlers: [], actions: [] });
    for (const framework of ['vue', 'svelte'] as const) {
      const markup = componentMarkup(code[framework]!);
      expect(markup).not.toMatch(/template|snippet/);
      expect(markup.replace(/>\s+</g, '><')).toContain('<m-card headline="Peaks"><m-button variant="tonal">Save</m-button></m-card>');
    }
  });

  test('a set\'s code holds every value, its state named once each, and reads as its elements', async () => {
    const { componentMarkup } = await import('../src/client/playground/edit');
    const { exampleCode } = await import('../src/server/example-block');
    const { codeSet } = await import('../src/server/code-set');
    const codes = codeSet(['off', 'on'].map(label => ({ label, code: exampleCode({ slug: 'button', config: { text: 'Follow', toggle: true, selected: label === 'on' }, handlers: [], actions: [] }).code })));
    expect(codes.html).toBe('<m-button toggle>Follow</m-button>\n<m-button selected toggle>Follow</m-button>\n');
    expect(codes.vanilla).toContain('document.body.append(offButton.element, onButton.element);');
    expect(codes.react).toContain('const [offSelected, setOffSelected] = useState(false);\n  const [onSelected, setOnSelected] = useState(true);');
    expect(codes.vue).toContain('v-model="onSelected"');
    expect(codes.svelte).toContain('bind:selected={onSelected}');
    for (const framework of ['react', 'solid', 'svelte', 'vue'] as const) {
      expect(codes[framework]!.match(/from 'material\//g)).toHaveLength(1);
      expect(componentMarkup(codes[framework]!).match(/<m-button\b/g)).toHaveLength(2);
    }
  });

  test('a parented set wraps children inside the parent in all six frameworks and reads back as elements', async () => {
    const { componentMarkup } = await import('../src/client/playground/edit');
    const { exampleCode } = await import('../src/server/example-block');
    const { codeSet } = await import('../src/server/code-set');
    const parent = {
      code: exampleCode({ slug: 'text-field-group', config: { ariaLabel: 'Address' }, handlers: [], actions: [] }).code,
      childrenKey: 'fields',
    };
    const items = [
      { label: 'street', config: { label: 'Street' } },
      { label: 'city', config: { label: 'City' } },
      { label: 'postcode', config: { label: 'Postcode' } },
    ];
    const codes = codeSet(items.map(item => ({ label: item.label, code: exampleCode({ slug: 'text-field', config: item.config, handlers: [], actions: [] }).code })), parent);
    expect(codes.html).toBe(
      '<m-text-field-group aria-label="Address">\n'
      + '  <m-text-field label="Street"></m-text-field>\n'
      + '  <m-text-field label="City"></m-text-field>\n'
      + '  <m-text-field label="Postcode"></m-text-field>\n'
      + '</m-text-field-group>\n',
    );
    expect(codes.vanilla).toContain("import { createTextField, createTextFieldGroup } from 'material';");
    expect(codes.vanilla).toContain('fields: [street, city, postcode]');
    expect(codes.vanilla).toContain('document.body.append(textFieldGroup.element);');
    expect(codes.react).toContain("import { TextFieldGroup, TextField } from 'material/react';");
    expect(codes.react).toContain('<TextFieldGroup ariaLabel="Address">');
    expect(codes.vue).toContain("import { MTextFieldGroup, MTextField } from 'material/vue';");
    expect(codes.vue).toContain('<MTextFieldGroup aria-label="Address">');
    expect(codes.svelte).toContain("import { TextFieldGroup, TextField } from 'material/svelte';");
    expect(codes.solid).toContain("import { TextFieldGroup, TextField } from 'material/solid';");
    for (const framework of ['react', 'solid', 'svelte', 'vue'] as const) {
      expect(codes[framework]!.match(/from 'material\//g)).toHaveLength(1);
      const markup = componentMarkup(codes[framework]!).replace(/>\s+</g, '><');
      expect(markup).toContain('<m-text-field-group aria-label="Address"><m-text-field label="Street"></m-text-field><m-text-field label="City"></m-text-field><m-text-field label="Postcode"></m-text-field></m-text-field-group>');
    }
  });

  test('handlers and values that are not plain are left out', async () => {
    const { componentMarkup } = await import('../src/client/playground/edit');
    expect(componentMarkup('<Button variant="filled" onClick={save} disabled={false} icon={icon}>Save</Button>'))
      .toBe('<m-button variant="filled">Save</m-button>');
  });
});

describe('a picker figure and its code', () => {
  // The preview once had dates its code did not (the owner, 2026-11-30): both come from the figure's options.
  test('show the same value', async () => {
    const { handleRequest } = await import('../server');
    for (const slug of ['datepicker', 'timepicker']) {
      const html = await (await handleRequest(new Request(`http://localhost/components/${slug}/`))).text();
      expect(html).not.toContain('{day+');
      const blocks = html.split(`<md3-catalog-${slug}-figure `).slice(1);
      expect(blocks.length).toBeGreaterThan(5);
      for (const block of blocks) {
        const options = JSON.parse(/config="([^"]*)"/.exec(block)![1]!.replaceAll('&quot;', '"')) as { value: string | string[] };
        const code = block.replace(/<[^>]*>/g, '').replaceAll('&#x27;', "'").replaceAll('&quot;', '"');
        for (const value of [options.value].flat()) expect(code, `${slug} ${value}`).toContain(value);
      }
    }
  });
});

describe('the preview is what its code says (the owner, 2026-11-30)', () => {
  type Attributes = Record<string, string>;
  // What a template holds is not shown: a script takes it from there (the lists' settings pages).
  const tagsOf = (markup: string, name: string): Attributes[] => [...markup.replace(/<(script|template)\b[\s\S]*?<\/\1>/g, '').matchAll(new RegExp(`<${name}((?:\\s[^>]*)?)>`, 'g'))]
    .map(([, source]) => Object.fromEntries([...`${source} `.matchAll(/([a-z][\w-]*)(?:="([^"]*)")?(?=[\s>])/g)].map(([, key, value]) => [key!, value ?? ''])));
  // Page-only: hooks and classes; the app bar's scroll target, an id the page makes unique.
  const pageOnly = (name: string) => /^(class|style|id|slot|scroll-target|data-.*)$/.test(name);
  test('every figure has its code\'s options, or declares why not', async () => {
    const { figuresOf, PLAYGROUND_PAGES } = await import('../src/server/component-properties');
    const { elementMeta } = await import('../src/server/elements-meta');
    const { exampleCode } = await import('../src/server/example-block');
    const wrong: string[] = [];
    let compared = 0, drawn = 0;
    for (const slug of PLAYGROUND_PAGES) {
      const meta = elementMeta(slug)!;
      const names = [`m-${meta.name}`, ...(meta.children ? [`m-${meta.children.name}`] : [])];
      for (const { at, slug: own, markup, html, preview } of figuresOf(slug)) {
        // One a catalog script draws is given its options: its code must be what they write. Only the picker's, the
        // dialog's and the like being open is the script's to do.
        const given = /<md3-catalog-[a-z]+-figure [^>]*\bconfig="([^"]*)"/.exec(markup)?.[1];
        if (given) {
          const options = JSON.parse(given.replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')) as Record<string, unknown>;
          const written = [options, { ...options, open: true }].map(config => { try { return exampleCode({ slug: own, config, handlers: [], actions: [] }).code.html; } catch { return null; } });
          // In an app, whose whole code it is part of (scene-code.ts), the element has them.
          const same = (code: string | null | undefined) => {
            const [mine, theirs] = [html, code ?? ''].map(source => Object.entries(tagsOf(source, names[0]!)[0] ?? { none: '' }).filter(([key]) => !pageOnly(key) && !['anchor', 'for', 'open'].includes(key)).sort().join('|'));
            return mine === theirs;
          };
          if (!written.includes(html) && !(html.includes('<m-scaffold') && written.some(same))) wrong.push(`${slug} ${at}: its code is not what its figure is given`);
          drawn++;
          continue;
        }
        if (markup.includes('<md3-catalog-')) { wrong.push(`${slug} ${at}: drawn by a script from options of its own`); continue; }
        // What the code's script sets (an icon, or a property like an evenly spaced list) is not in its markup.
        const byScript = new Set([...html.matchAll(/setAttribute\('([\w-]+)'/g), ...html.matchAll(/\.([\w-]+) = /g)].map(match => match[1]!));
        const found: string[] = [];
        for (const name of names) {
          const code = tagsOf(html, name), shown = tagsOf(markup, name);
          if (name === names[0] && code.length !== shown.length) wrong.push(`${slug} ${at}: ${code.length} ${name} in the code, ${shown.length} shown`);
          code.forEach((attributes, index) => {
            const other = shown[index];
            if (!other) return;
            for (const key of new Set([...Object.keys(attributes), ...Object.keys(other)])) if (!pageOnly(key) && !byScript.has(key) && attributes[key] !== other[key]) found.push(key);
          });
        }
        compared++;
        const declared = Object.keys(preview?.set ?? {}).length;
        if (found.length > declared) wrong.push(`${slug} ${at}: ${found.join(', ')} differ${declared ? `, ${declared} declared` : ''}`);
        if (declared && !found.length) wrong.push(`${slug} ${at}: declares a difference it does not have`);
      }
    }
    expect(wrong).toEqual([]);
    expect(drawn).toBe(69);
    expect(compared).toBeGreaterThan(340);
  });

  test('a declared difference says why', async () => {
    const { validatePlaygroundPage } = await import('../src/client/playground/schema');
    const page = (preview: unknown) => ({ component: 'x', groups: [{ key: 'a', title: 'A', text: 'A.', values: [{ label: 'a', preview }] }] });
    expect(validatePlaygroundPage(page({ set: { variant: 'standard' }, because: 'It opens over the page.' }))).toEqual([]);
    for (const bad of [{ set: { variant: 'standard' } }, { set: {}, because: 'x' }, { because: 'x' }, 'x']) expect(validatePlaygroundPage(page(bad)).length).toBe(1);
  });
});

test("a stage's settings button is under the mode's in the bottom corner; a still stage has none", () => {
  const block = (staged: 'settings' | 'still') => renderPlayground({ id: 'p', slug: 'button', values: [] }, { key: 'k', name: 'n', figure: '<i></i>', staged });
  const corner = (html: string) => /playground__corner--bottom-start">(.*?)<\/div>/.exec(html)?.[1] ?? '';
  expect(corner(block('settings'))).toMatch(/playground__tool--mode.*playground__tool--settings/);
  expect(corner(block('settings'))).toContain('aria-expanded="false"');
  expect(corner(block('still'))).toContain('playground__tool--mode');
  expect(block('still')).not.toContain('playground__tool--settings');
});
