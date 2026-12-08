import { describe, expect, test } from 'bun:test';
import { preloadLinkHeader } from '../src/server/early-hints';

const home = `<link rel="preload" href="/fonts/GoogleSans-latin-wght.woff2" as="font" type="font/woff2" crossorigin />
<link rel="preload" href="/fonts/IoskeleyMono-latin-400.woff2" as="font" type="font/woff2" crossorigin />
<link rel="preload" href="/dist/css/home.abc1234567.css" as="style" />
<link rel="stylesheet" href="/dist/css/home.abc1234567.css" />
<link rel="preload" as="style" href="/dist/element-css/80a57987f5/button.css">`;

describe('Early Hints', () => {
  test('the header repeats the font preloads and the page sheet, not the element sheets', () => {
    expect(preloadLinkHeader(home)).toBe(
      '</fonts/GoogleSans-latin-wght.woff2>; rel=preload; as=font; type=font/woff2; crossorigin, '
      + '</fonts/IoskeleyMono-latin-400.woff2>; rel=preload; as=font; type=font/woff2; crossorigin, '
      + '</dist/css/home.abc1234567.css>; rel=preload; as=style',
    );
  });

  test('a page with no preloads sends no header', () => {
    expect(preloadLinkHeader('<link rel="stylesheet" href="/dist/css/page.css" />')).toBeNull();
  });
});
