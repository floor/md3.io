import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';

describe('Search overview playgrounds', () => {
  test('renders Bar configurations, Style, Layout, and Disabled with local avatars and Material controls', async () => {
    const res = await handleRequest(new Request('http://localhost/components/search/'));
    expect(res.status).toBe(200);
    const html = await res.text();
    const withoutCode = html.replace(/<pre\b[\s\S]*?<\/pre>|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi, '');

    // New sections replace the old "Search view" group; Hero, Glance, and Disabled stay.
    expect(withoutCode).toContain('id="property-bar"');
    expect(withoutCode).toContain('Bar configurations');
    expect(withoutCode).toContain('id="property-style"');
    expect(withoutCode).toContain('id="property-layout"');
    expect(withoutCode).toContain('id="property-disabled"');
    expect(withoutCode).not.toContain('id="property-view"');

    // Bar configurations: 4 stacked bars with hinted search text.
    expect(withoutCode).toContain('Leading menu icon and trailing avatar');
    expect(withoutCode).toContain('Leading menu icon and trailing search icon');
    expect(withoutCode).toContain('Leading menu icon and trailing overflow menu');
    expect(withoutCode).toContain('Leading menu icon, trailing search icon and avatar');

    // Style: contained and divided captions backed by M3 Search specs.
    expect(withoutCode).toContain('persistent, filled container, expressive motion, and rounded shape');
    expect(withoutCode).toContain('uses a divider to separate the search bar from suggestions and results');

    // Layout: 2x2 grid naming layout and style.
    expect(withoutCode).toContain('Full-screen layout in the contained style');
    expect(withoutCode).toContain('Docked layout in the contained style');
    expect(withoutCode).toContain('Full-screen layout in the divided style');
    expect(withoutCode).toContain('Docked layout in the divided style');

    // Working apps (2026-12-25): a mail app's messages, which the search narrows, and recipes with local photos.
    expect(withoutCode).toContain('Train to Sintra from Lisbon');
    expect(withoutCode).toContain('Lisbon packing list');
    expect(withoutCode).toContain('Strawberry jam');
    expect(withoutCode.match(/data-search-opened/g)).toHaveLength(6);
    expect(withoutCode).toContain('/dist/photos/');
    expect(withoutCode).not.toMatch(/picsum\.photos\/id\//);
  });
});
