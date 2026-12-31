import { describe, expect, test } from 'bun:test';
import { minorAfter, otherSiteOrigin, previewFromTag } from '../src/server/releases';

// A site's own reads of the other are not visits: they never go through the public address, where they are counted.
describe('where a site reads the other one', () => {
  const production = { NODE_ENV: 'production', PORT: '4300' };
  const preview = { NODE_ENV: 'production', PORT: '4301', MD3_PREVIEW: 'next' };

  test('the two published sites read each other on the server they share', () => {
    expect(otherSiteOrigin(production)).toBe('http://127.0.0.1:4301');
    expect(otherSiteOrigin(preview)).toBe('http://127.0.0.1:4300');
  });

  test('a dev server, a test and a check read neither site', () => {
    expect(otherSiteOrigin({ PORT: '4302', MD3_LIVE_RELOAD_PORT: '4303' })).toBeUndefined();
    expect(otherSiteOrigin({ PORT: '0', HOST: '127.0.0.1' })).toBeUndefined();
    expect(otherSiteOrigin({ PORT: '0', MD3_PREVIEW: 'next' })).toBeUndefined();
    expect(otherSiteOrigin({ NODE_ENV: 'production', PORT: '4300', MD3_LIVE_RELOAD_PORT: '4309' })).toBeUndefined();
  });

  test('a server that reads neither names its preview by the minor after Stable', () => {
    expect(minorAfter('3.23.23')).toBe('3.24.0');
    expect(minorAfter(undefined)).toBeUndefined();
    expect(previewFromTag('3.23.24-next.1', '3.23.23')).toBe('3.24.0');
    expect(previewFromTag('3.22.0-next.4', '3.23.23')).toBe('3.24.0');
    // A tag of a later minor is a preview of its own; without a tag there is no number.
    expect(previewFromTag('3.24.0-next.2', '3.23.23')).toBe('3.24.0-next.2');
    expect(previewFromTag('4.0.0-next.1', '3.23.23')).toBe('4.0.0-next.1');
    expect(previewFromTag(undefined, '3.23.23')).toBeUndefined();
  });

  test('a named address wins', () => {
    expect(otherSiteOrigin({ ...production, MD3_PREVIEW_ORIGIN: 'http://127.0.0.1:9' })).toBe('http://127.0.0.1:9');
    expect(otherSiteOrigin({ PORT: '0', MD3_PREVIEW: 'next', MD3_PRODUCTION_ORIGIN: 'http://127.0.0.1:8' })).toBe('http://127.0.0.1:8');
  });

  test('the ports are those the two sites are started on', async () => {
    const app = async (file: string) => (await import(`../${file}`)).default.apps[0].env;
    expect(String((await app('ecosystem.production.config.cjs')).PORT)).toBe('4300');
    expect(String((await app('ecosystem.next.config.cjs')).PORT)).toBe('4301');
  });
});
