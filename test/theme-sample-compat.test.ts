import { expect, test } from 'bun:test';
import { FRAMEWORKS } from '../src/shared/frameworks';
import { PLAYGROUND_PAGES } from '../src/server/component-properties';
import { handleRequest } from '../server';
import { assertPropertySamples, defaultSample } from '../scripts/theme-samples';

test('every component generates a default sample in each framework and mode', () => {
  for (const slug of PLAYGROUND_PAGES) {
    for (const mode of ['light', 'dark'] as const) {
      for (const { id } of FRAMEWORKS) {
        expect(defaultSample(slug, mode, id).trim(), `${slug}/${mode}/${id}`).not.toBe('');
      }
    }
  }
});

const overview = async (slug: string) => {
  const response = await handleRequest(new Request(`http://localhost/components/${slug}/`));
  expect(response.status).toBe(200);
  return response.text();
};

test('every property figure has each framework snippet and carries no theme', async () => {
  // The scaffold's pages moved to Core (2026-12-22): its component address answers 301.
  for (const slug of PLAYGROUND_PAGES.filter(slug => slug !== 'scaffold')) assertPropertySamples(await overview(slug), slug);
  // It renders every component's page: close to the usual 5 s alone, over it beside other tests.
}, 20_000);

test('one missing framework snippet fails the figure check', async () => {
  const html = await overview('button');
  let removed = false;
  const incomplete = new HTMLRewriter()
    .on('.playground__code[data-code-url]', {
      element(element) {
        if (removed) return;
        element.removeAttribute('data-code-url');
        removed = true;
      },
    })
    .transform(html);

  expect(removed).toBe(true);
  expect(() => assertPropertySamples(incomplete, 'button')).toThrow('expected every framework snippet');
});
