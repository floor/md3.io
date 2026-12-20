import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import { isOptionalAddonAvailable } from '../src/shared/addon-availability';
import { sitemapPages } from '../src/server/seo';

const at = (path: string) => handleRequest(new Request(`http://localhost${path}`));

describe('the Virtual list availability guard', () => {
  test('the page follows what the installed material-addons provides', async () => {
    if (isOptionalAddonAvailable('virtual-list')) {
      expect((await at('/addons/virtual-list/')).status).toBe(200);
      expect((await at('/addons/virtual-list/develop/')).status).toBe(200);
      expect((await at('/addons/virtual-list/accessibility/')).status).toBe(200);
      expect((await at('/addons/virtual-list/playground/')).status).toBe(200);
      expect((await at('/preview/virtual-list/')).status).toBe(200);
      const catalog = await (await at('/addons/')).text();
      expect(catalog).toContain('href="/addons/virtual-list/"');
    } else {
      expect((await at('/addons/virtual-list/')).status).toBe(404);
      expect((await at('/addons/virtual-list/develop/')).status).toBe(404);
      expect((await at('/addons/virtual-list/accessibility/')).status).toBe(404);
      expect((await at('/addons/virtual-list/playground/')).status).toBe(404);
      expect((await at('/preview/virtual-list/')).status).toBe(404);
      const catalog = await (await at('/addons/')).text();
      expect(catalog).not.toContain('/addons/virtual-list/');
      expect(sitemapPages().map(page => page.path)).not.toContain('/addons/virtual-list/');
    }
  });

  test('the other add-ons answer either way', async () => {
    expect(isOptionalAddonAvailable('avatar')).toBe(true);
    expect((await at('/addons/avatar/')).status).toBe(200);
  });
});
