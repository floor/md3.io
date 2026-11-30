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
