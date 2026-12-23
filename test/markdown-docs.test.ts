// The documentation as Markdown for AI tools (FLO-1564): /llms.txt, /llms-full.txt and the
// .md twins of the guides and of a component's Develop and Accessibility tabs.
import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';

const get = async (path: string) => {
  const response = await handleRequest(new Request(`http://localhost${path}`));
  return { status: response.status, type: response.headers.get('content-type') ?? '', robots: response.headers.get('x-robots-tag'), body: await response.text() };
};

describe('Markdown for AI tools', () => {
  test('/llms.txt maps the library, and every link it gives answers 200 with Markdown', async () => {
    const llms = await get('/llms.txt');
    expect([llms.status, llms.type, llms.robots]).toEqual([200, 'text/plain; charset=utf-8', null]);
    expect(llms.body).toStartWith('# md3.io: material, Material 3 Expressive components for the web\n\n> ');
    // Develop left the rail (2026-12-22): the guides are Get started's and Core's.
    for (const heading of ['## Get started', '## Core', '## Why material', '## Components', '## Optional']) expect(llms.body).toContain(heading);
    const links = [...llms.body.matchAll(/https:\/\/md3\.io(\/[^)\s]+\.(?:md|txt))/g)].map(match => match[1]!);
    expect(links.length).toBeGreaterThan(40);
    for (const link of new Set(links)) {
      const page = await get(link);
      expect([link, page.status]).toEqual([link, 200]);
    }
  }, 30_000);
  test('a guide and a component tab have their Markdown twin, examples as code, facts filled in', async () => {
    const guide = await get('/styles/custom-properties.md');
    expect([guide.status, guide.type]).toEqual([200, 'text/markdown; charset=utf-8']);
    expect(guide.body).toStartWith('# Custom properties');
    const develop = await get('/components/slider/develop.md');
    expect(develop.body).toStartWith('# Sliders');
    expect(develop.body).not.toContain('```example');
    expect(develop.body).toContain("```js\nimport { createSlider } from 'material';");
    expect(develop.body).not.toMatch(/^## Accessibility/m);
    const accessibility = await get('/components/slider/accessibility.md');
    expect(accessibility.body).toStartWith('# Sliders: accessibility');
    expect(accessibility.body).toContain('| Lower handle | `slider` | The label with “minimum” |  |');
    const full = (await get('/llms-full.txt')).body;
    expect(full).not.toContain('{{material.');
    // The add-ons are not published: nothing names them, and every Markdown link answers.
    expect(full).not.toMatch(/material-addons|\/addons\//);
    const twins = [...new Set([...full.matchAll(/https:\/\/md3\.io(\/[^)\s#]+\.md)/g)].map(match => match[1]!))];
    expect(twins.length).toBeGreaterThan(30);
    expect((await Promise.all(twins.map(async path => [path, (await get(path)).status] as const))).filter(([, status]) => status !== 200)).toEqual([]);
  });
  test('an HTML page points to its Markdown twin', async () => {
    expect((await get('/components/slider/develop/')).body).toContain('<link rel="alternate" type="text/markdown" href="/components/slider/develop.md" />');
    expect((await get('/styles/custom-properties/')).body).toContain('<link rel="alternate" type="text/markdown" href="/styles/custom-properties.md" />');
  });
  test('framework links and Markdown twins belong to the separate guides', async () => {
    const index = await get('/core/frameworks.md');
    expect(index.body).toContain('[factories](https://md3.io/core/architecture/factory.md)');
    expect(index.body).not.toContain('## Events');
    const react = await get('/core/frameworks/react.md');
    expect([react.status, react.type]).toEqual([200, 'text/markdown; charset=utf-8']);
    expect(react.body).toStartWith('# React');
    expect(react.body).toContain('## Events');
    expect(react.body).toContain('https://md3.io/core/architecture/web-components.md');
    const factory = await get('/core/architecture/factory.md');
    expect(factory.body).toStartWith('# Factory');
    const html = await get('/core/frameworks/react/');
    expect(html.body).toContain('<link rel="alternate" type="text/markdown" href="/core/frameworks/react.md" />');
    expect(html.body).toContain('href="/get-started/installation/"');
    expect(html.body).toContain('href="/core/architecture/web-components/"');
    expect(html.body).toContain('href="#events">Events</a>');
    expect(html.body).toContain('"name":"Frameworks","item":"https://md3.io/core/frameworks/"');
  });
});
