// The property block's server markup (src/client/components/property-block/render.ts) and the dialog's
// Overview built on it (src/server/component-properties.ts).
import { describe, expect, test } from 'bun:test';
import { renderPropertyBlocks } from '../src/client/components/property-block/render';
import { propertyOverview } from '../src/server/component-properties';

const links = { playground: '', develop: '', codeIcon: '', playIcon: '' };
const blocksOf = (html: string) => html.split('class="catalog-visual catalog-visual--').slice(1).filter(part => part.includes('property-stage--apart'));

describe('renderPropertyBlocks', () => {
  const html = renderPropertyBlocks({
    id: 'property-size', slug: 'dialog', row: true, tools: { open: 'alarm' },
    frameworks: [{ id: 'vanilla', label: 'Vanilla', logo: '<svg/>' }, { id: 'react', label: 'React', logo: '<svg/>' }],
    values: [
      { key: 'small', name: 'small dialog', figure: '<figure>1</figure>', codes: [{ framework: 'vanilla', html: 'v' }, { framework: 'react', html: 'r' }] },
      { key: 'plain', name: 'plain dialog', figure: '<figure>2</figure>', tools: { mode: false } },
    ],
  });

  test('lays the blocks out in a row when asked', () => {
    expect(html.startsWith('<div class="property-stages property-stages--row">')).toBe(true);
  });

  test('starts the open button off, its label naming the value', () => {
    expect(html).toContain('property-tool--open property-reveal" data-icon="alarm" aria-label="Open the small dialog" disabled');
  });

  test('gives a value with code its code button, its view, and a framework menu when it has several', () => {
    const [withCode] = blocksOf(html);
    expect(withCode).toContain('aria-controls="property-size-small-code"');
    expect(withCode).toContain('<div class="property-code-view" id="property-size-small-code" hidden>');
    expect(withCode).toContain('<pre class="property-code" data-framework="vanilla">v</pre>');
    expect(withCode).toContain('<pre class="property-code" data-framework="react" hidden>r</pre>');
    expect(withCode).toContain('property-tool--framework');
  });

  test('leaves out what a value has not: no code button without code, no mode button when it says so', () => {
    const [, plain] = blocksOf(html);
    expect(plain).not.toContain('property-tool--code');
    expect(plain).not.toContain('property-tool--mode');
    expect(plain).toContain('property-tool--open');
  });
});

describe("the dialog's Overview", () => {
  const { html } = propertyOverview('dialog', links, 'Dialog');
  const blocks = blocksOf(html);

  test('shows its five values in blocks: Size one under the other, Dividers side by side', () => {
    expect(blocks).toHaveLength(5);
    expect(html.match(/class="property-stages"/g)).toHaveLength(1);
    expect(html.match(/class="property-stages property-stages--row"/g)).toHaveLength(1);
  });

  test('gives every block its code in the six frameworks, vanilla first and shown', () => {
    for (const block of blocks) {
      const frameworks = [...block.matchAll(/<pre class="property-code" data-framework="([a-z]+)"( hidden)?>/g)].map(([, framework, hidden]) => `${framework}${hidden ? '' : '*'}`);
      expect(frameworks).toEqual(['vanilla*', 'html', 'react', 'vue', 'svelte', 'solid']);
    }
  });

  test("writes out the size it shows in each framework's code", () => {
    const small = blocks[0]!;
    expect(small).toContain('size</span>: <span class="hljs-string">&#x27;small&#x27;');
    expect(small).toContain('size</span>=<span class="hljs-string">&quot;small&quot;');
  });
});
