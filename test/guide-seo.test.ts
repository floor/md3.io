import { describe, expect, it } from 'bun:test';
import { documentTitle, structuredData } from '../src/server/seo';

describe('guide SEO', () => {
  it('ties each framework guide to Material Design 3 Expressive', () => {
    for (const name of ['React', 'Vue', 'Svelte', 'Solid']) {
      const title = documentTitle(`/core/frameworks/${name.toLowerCase()}/`, name);
      expect(title).toBe(`${name} components for Material Design 3 Expressive`);
      expect(title.length).toBeLessThanOrEqual(65);
    }
  });
  it('names Material Design 3 in the other guides', () => {
    expect(documentTitle('/styles/stylesheets/', 'Stylesheets')).toBe('Stylesheets – Material Design 3 for the web');
    expect(documentTitle('/styles/custom-properties/', 'Custom properties')).toBe('Custom properties – Material Design 3 for the web');
  });
  it('describes a guide as a TechArticle about Material Design 3 Expressive and its framework', () => {
    const [, article] = structuredData('/core/frameworks/react/', 'React', 'D', 'Develop', { created: '2026-09-30', updated: '2026-11-30' }) as Record<string, unknown>[];
    expect(article).toMatchObject({ '@type': 'TechArticle', headline: 'React components for Material Design 3 Expressive', datePublished: '2026-09-30', dateModified: '2026-11-30' });
    expect(article!.about).toEqual([{ '@type': 'Thing', name: 'Material Design 3 Expressive' }, { '@type': 'Thing', name: 'React' }]);
    expect(structuredData('/core/frameworks/react/', 'React', 'D', 'Develop')).toHaveLength(1);
  });
});
