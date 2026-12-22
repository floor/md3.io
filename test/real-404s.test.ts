import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';

const get = (path: string) => handleRequest(new Request(`http://localhost${path}`));

describe('component slug and web-components 301 redirects', () => {
  test('redirects M3 and plural component slugs to md3.io ids, keeping valid tabs', async () => {
    const cases: [string, string][] = [
      ['/components/buttons/', '/components/button/'],
      ['/components/progress-indicator/develop/', '/components/progress/develop/'],
      ['/components/progress-indicators/', '/components/progress/'],
      ['/components/date-picker/develop/', '/components/datepicker/develop/'],
      ['/components/floating-action-buttons/', '/components/fab/'],
      ['/components/checkboxes/develop/', '/components/checkbox/develop/'],
      ['/components/tabs/guidelines/', '/components/tabs/'],
      ['/components/buttons/guidelines/', '/components/button/'],
      ['/components/buttons/?framework=react', '/components/button/?framework=react'],
    ];
    for (const [from, to] of cases) {
      const response = await get(from);
      expect([from, response.status, response.headers.get('Location')]).toEqual([from, 301, to]);
    }
  });

  test('redirects /components/web-components/ to /core/architecture/web-components/', async () => {
    const response = await get('/components/web-components/');
    expect(response.status).toBe(301);
    expect(response.headers.get('Location')).toBe('/core/architecture/web-components/');
    const target = await get('/core/architecture/web-components/');
    expect(target.status).toBe(200);
  });

  test('leaves unknown component slugs and unknown subpaths of real components as 404', async () => {
    for (const path of [
      '/components/not-a-component/',
      '/components/not-a-component/develop/',
      '/components/tabs/anything/',
      '/components/button/develop/null/',
      '/components/button/wp-login.php',
    ]) {
      const response = await get(path);
      expect([path, response.status]).toEqual([path, 404]);
    }
  });
});
