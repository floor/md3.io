import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import { componentSlugs } from '../src/shared/components';
import { isHiddenComponent } from '../src/shared/visibility';
import { composeFullName, guidelinesFullName, referenceProse } from '../src/server/specs-references';
import { isComposeShown } from '../src/server/specs-tokens';

const bareCompose = /\bCompose\b(?!\s+(?:Material|M3)\b)/;
const urlName = />\s*(?:https?:\/\/)?m3\.material\.io(?:\s|<|,)/;
const textOf = (html: string) => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<[^>]*>/g, ' ');
const stripNotes = (html: string) => html.replace(/<span class="token-impl__detail">[\s\S]*?<\/span>/g, '').replace(/<dl class="matrix-detail"[\s\S]*?<\/dl>/g, '');
const pages = ['/core/design-tokens/', '/core/design-tokens/reference/', '/core/design-tokens/coverage/', ...componentSlugs.filter(slug => !isHiddenComponent(slug)).map(slug => `/components/${slug}/specs/`)];

describe('Specs reference names', () => {
  test('the grep catches the former labels before checking their replacements', () => {
    const former = '<a href="https://m3.material.io">m3.material.io</a> vs Compose';
    expect(bareCompose.test(textOf(former))).toBe(true);
    expect(urlName.test(former)).toBe(true);
    expect(referenceProse("Compose's value; Compose M3; Compose Material 3")).toBe("Compose Material 3's value; Compose M3; Compose Material 3");
  });
  for (const path of pages) test(`${path} names both references and expands upstream shorthand`, async () => {
    const response = await handleRequest(new Request(`http://localhost${path}`));
    const html = await response.text();
    expect(response.status).toBe(200);
    if (path === '/core/design-tokens/reference/') {
      // The token Matrix replaces the property facts/cards with shared token columns and filters.
      expect(html).toContain('<span>Material Design 3</span>');
      if (isComposeShown()) expect(html).toContain('aria-label="Compose Material 3"');
      else expect(stripNotes(html)).not.toContain('Compose');
      expect(html).not.toContain('<dt>Guidelines</dt>');
    } else {
      expect(html.split(guidelinesFullName)).toHaveLength(2); // in the intro; the reference's card links the guidelines (the owner, 2026-12-06)
      // A component's page and the overview: the reference's card (the owner, 2026-12-07); the other index pages: the facts.
      const component = path.startsWith('/components/') || path === '/core/design-tokens/' || path === '/core/design-tokens/coverage/';
      // The Overview's status table and Coverage's introduction replace their cards (the owner, 2026-12-16 and 12-17);
      // a component's page keeps its reference card.
      if (path === '/core/design-tokens/') expect(html).toContain('<div class="matrix-panel token-table specs-status">');
      else if (path === '/core/design-tokens/coverage/') expect(html).toContain('<p class="specs-intro">');
      else if (component) expect(html).toMatch(/<div class="matrix-card__figure">[\d,]+<\/div><div class="matrix-card__caption">tokens<\/div>/); // Applicability notes now follow the token figure.
      else expect(html).toMatch(/<dt>Guidelines<\/dt><dd><a [^>]*>Material Design 3</);
      if (isComposeShown()) expect(html.split(composeFullName)).toHaveLength(component ? 2 : 3);
      else expect(stripNotes(html)).not.toContain('Compose');
    }
    expect(bareCompose.test(textOf(html))).toBe(false);
    expect(urlName.test(html)).toBe(false);
    expect(html).not.toContain('with no specification value');
    expect(html).not.toContain('Compose tokens measured');
  });
});
