import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import { componentSlugs } from '../src/shared/components';
import { isHiddenComponent } from '../src/shared/visibility';
import { composeFullName, guidelinesFullName, referenceProse } from '../src/server/specs-references';

const bareCompose = /\bCompose\b(?!\s+(?:Material 3|M3)\b)/;
const urlName = />\s*(?:https?:\/\/)?m3\.material\.io(?:\s|<|,)/;
const textOf = (html: string) => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<[^>]*>/g, ' ');
const pages = ['/specs/', '/specs/matrix/', '/specs/coverage/', ...componentSlugs.filter(slug => !isHiddenComponent(slug)).map(slug => `/components/${slug}/specs/`)];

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
    expect(html.split(guidelinesFullName)).toHaveLength(2); // in the intro; the facts link reads Material Design 3 (the owner, 2026-12-06)
    expect(html).toMatch(/<dt>M3 guidelines<\/dt><dd><a [^>]*>Material Design 3</);
    expect(html.split(composeFullName)).toHaveLength(3);
    expect(bareCompose.test(textOf(html))).toBe(false);
    expect(urlName.test(html)).toBe(false);
    expect(html).not.toContain('with no specification value');
    expect(html).not.toContain('Compose tokens measured');
  });
});
