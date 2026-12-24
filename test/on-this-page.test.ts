import { expect, test } from 'bun:test';
import { propertyOverview } from '../src/server/component-properties';
const links = { playground: '#playground', develop: '#develop', codeIcon: '', playIcon: '' };
test('component and add-on introductions keep their named anchor without an extra heading or list entry', () => {
  for (const slug of ['button', 'dialog', 'avatar', 'stepper']) {
    const { html, toc } = propertyOverview(slug, links, slug);
    expect(html).toContain('<section class="property-note" id="property-expressive" aria-label="Overview"><div class="property-note__body">');
    expect(html).not.toContain('>At a glance</h2>');
    expect(html).not.toContain('aria-labelledby="property-expressive"');
    expect(toc.some(item => item.id === 'property-expressive')).toBe(false);
    expect(html).toContain('property-note__points');
    expect(html).toContain('property-note__figure');
  }
});

import { renderOnThisPage } from '../src/server/on-this-page';
import { handleRequest } from '../server';
test('one shared contents renderer adds each kind of page title, keeps subsection levels and hides a title alone', () => {
  for (const [path, title] of [['/components/button/', 'Overview'], ['/components/button/develop/', 'Develop'], ['/components/button/accessibility/', 'Accessibility'], ['/addons/avatar/', 'Overview'], ['/addons/avatar/develop/', 'Develop']]) {
    const html = renderOnThisPage({ path: path!, title: 'Unused component title', component: true, toc: [{ id: 'section', title: 'Section', level: 3 }] });
    expect(html).toContain(`<a href="${path}" data-page-top aria-current="location">${title}</a>`);
    expect(html).toContain('class="doc-toc__sub doc-toc__sub--3"');
  }
  expect(renderOnThisPage({ path: '/develop/start/', title: 'A <title>', component: false, toc: [{ id: 'first', title: 'First' }] })).toContain('>A &lt;title&gt;</a>');
  expect(renderOnThisPage({ path: '/develop/start/', title: 'Start', component: false, toc: [] })).toBe('');
  expect(renderOnThisPage({ path: '/components/button/accessibility/', title: 'Button', component: true, toc: [{ id: 'accessibility', title: 'Accessibility' }] })).toBe('');
  expect(renderOnThisPage({ path: '/get-started/frameworks/', title: 'Frameworks', component: false, toc: [], tocs: [{ framework: 'react', items: [{ id: 'react-start', title: 'Start' }] }] })).toContain('data-for-framework="react"');
});
test('served component tabs, add-ons and Docs link the page title to a page visit without making the article focusable', async () => {
  for (const [path, title] of [['/components/button/', 'Overview'], ['/components/button/develop/', 'Develop'], ['/addons/avatar/', 'Overview'], ['/addons/avatar/develop/', 'Develop'], ['/get-started/installation/', 'Installation']]) {
    const html = await (await handleRequest(new Request('http://localhost'+path))).text();
    expect(html).toContain('<article class="md">');
    expect(html).not.toContain('id="page-content-top"');
    expect(html).not.toMatch(/<article[^>]*tabindex/);
    expect(html).toContain(`<a href="${path}" data-page-top aria-current="location">${title}</a>`);
  }
});
