import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import { components, initialComponentState, componentCode, componentDeprecations, elementConfig, type ComponentState } from '../src/shared/components';
import { elementMeta } from '../src/server/elements-meta';
import { frameworkCode } from '../src/shared/frameworks';
import { searchSite } from '../src/server/search';
import { sitemapPages } from '../src/server/seo';

const get = (path: string, method = 'GET') => handleRequest(new Request(`http://localhost${path}`, { method }));

describe('App bar naming and compatibility', () => {
  test('legacy playground, docs and preview URLs redirect once with query strings intact', async () => {
    for (const prefix of ['/components/', '/docs/components/', '/preview/']) {
      for (const [oldSlug,newSlug] of [['top-app-bar','app-bar'],['drawer','navigation-drawer']]) for (const method of ['GET', 'HEAD']) {
        const query = '?framework=vue&theme=ocean&type=large&title=A%26B';
        const response = await get(`${prefix}${oldSlug}/${query}`, method);
        expect(response.status).toBe(301);
        // A component's documentation is its Develop tab now: the old docs address goes there.
        expect(response.headers.get('Location')).toBe(prefix === '/docs/components/' ? `/components/${newSlug}/develop/${query}` : `${prefix}${newSlug}/${query}`);
        expect((await get(response.headers.get('Location')!, method)).status).toBe(200);
      }
    }
  });

  test('canonical pages, sitemap and search use App bars', async () => {
    for (const path of ['/components/app-bar/', '/components/app-bar/develop/']) {
      const response = await get(path);
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(/<h1\b[^>]*>App bars<\/h1>/.test(html)).toBe(true);
      expect(html).toContain(`href="https://md3.io${path}"`);
      expect(html).not.toContain('href="/components/top-app-bar/"');
      expect(html).not.toContain('href="/docs/components/top-app-bar/"');
    }
    const paths = sitemapPages().map(page => page.path);
    expect(paths).toContain('/components/app-bar/');
    expect(paths).not.toContain('/components/top-app-bar/');
    expect(searchSite('createAppBar').find(result => result.section === 'Components')).toMatchObject({ title: 'App bars', url: '/components/app-bar/' });
  });

  test('the App bar Expressive note follows Known issues', async () => {
    const html = await (await get('/components/app-bar/')).text();
    const href = 'https://m3.material.io/components/app-bars/overview#0d652c97-f778-4d07-819b-58386137aa32';
    expect(html).toMatch(/id="property-known-issues"[\s\S]*?<\/section><p role="note">M3 Expressive recommends medium flexible/);
    expect(html).toContain(`href="${href}"`);
    expect(html.split(href)).toHaveLength(2);
  });

  test('frame styles retain the installed Material CSS name', async () => {
    const html = await (await get('/styles/frame/')).text();
    expect(html.includes('/styles/app-bar')).toBe(false);
    expect(html.includes('/styles/top-app-bar')).toBe(true);
  });

  test('the framework samples use the current name, not the deprecated TopAppBar', () => {
    const state = initialComponentState('app-bar');
    expect(components['app-bar'].factory).toBe('createAppBar');
    expect(componentCode('app-bar', state)).toContain('createAppBar');
    const meta = elementMeta('app-bar')!;
    expect(meta.name).toBe('app-bar');
    expect(meta.slotted?.length).toBeGreaterThan(0);
    for (const framework of ['html', 'react', 'vue', 'svelte', 'solid'] as const) {
      const code = frameworkCode(framework, meta, elementConfig('app-bar', state), { theme: 'baseline', mode: 'light' });
      expect(code).toMatch(/<m-app-bar|\bM?AppBar\b/);
      expect(code).not.toMatch(/top-app-bar|TopAppBar/);
    }
  });

  test('Navigation drawer uses its current name, and is not deprecated', async () => {
    for (const path of ['/components/navigation-drawer/', '/components/navigation-drawer/develop/']) {
      const response = await get(path);
      expect(response.status).toBe(200);
      expect(/<h1\b[^>]*>Navigation drawer<\/h1>/.test(await response.text())).toBe(true);
    }
    const meta = elementMeta('navigation-drawer')!;
    expect(meta.name).toBe('navigation-drawer');
    expect(meta.children?.name).toBe('navigation-drawer-item');
    expect(components['navigation-drawer'].factory).toBe('createNavigationDrawer');
    expect(componentCode('navigation-drawer', initialComponentState('navigation-drawer'))).toContain('createNavigationDrawer');
    expect(componentDeprecations['navigation-drawer']).toBeUndefined();
    expect(searchSite('createNavigationDrawer').find(result => result.section === 'Components')).toMatchObject({ title: 'Navigation drawer', url: '/components/navigation-drawer/' });
    expect(sitemapPages().map(page => page.path)).not.toContain('/components/drawer/');
  });

  test('modal and closed Navigation drawer samples use the same human-readable opener', () => {
    const patches: ComponentState[] = [{ variant: 'modal' }, { open: false }];
    for (const patch of patches) {
      const state = { ...initialComponentState('navigation-drawer'), ...patch };
      const code = componentCode('navigation-drawer', state);
      expect(code).toContain("text: 'Open navigation drawer'");
      expect(code).not.toContain('Open navigation-drawer');
    }
  });

  test('Bottom app bar is gone: its URLs redirect to Toolbar, query kept', async () => {
    for (const [from, to] of [['/components/bottom-app-bar/?x=1', '/components/toolbar/?x=1'], ['/docs/components/bottom-app-bar/', '/components/toolbar/develop/'], ['/preview/bottom-app-bar/', '/preview/toolbar/']] as const) {
      const response = await get(from);
      expect(response.status).toBe(301);
      expect(response.headers.get('location')).toBe(to);
    }
    expect(await (await get('/components/')).text()).not.toContain('/components/bottom-app-bar/');
    expect(sitemapPages().map(page => page.path)).not.toContain('/components/bottom-app-bar/');
    expect(searchSite('createBottomAppBar').filter(result => result.title === 'Bottom app bar')).toEqual([]);
  });
});
