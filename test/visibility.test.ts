import { describe, expect, test } from 'bun:test';
import { resolve } from 'node:path';
import { ids, startOf } from '../src/shared/builder';
import { componentSpecsPublic, isComponentSpecsPath, isHiddenPath, isSpecsPath, specsPublic } from '../src/shared/visibility';

async function withServer(extra: Record<string, string | undefined>, run: (origin: string) => Promise<void>): Promise<void> {
  const root = resolve(import.meta.dir, '..');
  const env: Record<string, string | undefined> = { ...process.env, HOST: '127.0.0.1', PORT: '0', ...extra };
  for (const key of Object.keys(extra)) if (extra[key] === undefined) delete env[key];
  const child = Bun.spawn([process.execPath, 'server.ts'], { cwd: root, env, stdout: 'pipe', stderr: 'pipe' });
  let startup = '';
  let readyResolve!: (origin: string) => void, readyReject!: (error: Error) => void;
  const ready = new Promise<string>((resolveReady, reject) => { readyResolve = resolveReady; readyReject = reject; });
  const drain = (async () => {
    const reader = child.stdout.getReader();
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        startup += new TextDecoder().decode(value);
        const match = /md3\.io ready at (http:\/\/[^\s]+)/.exec(startup);
        if (match) readyResolve(new URL(match[1]!).origin);
      }
    } finally { reader.releaseLock(); }
  })();
  const stderr = new Response(child.stderr).text();
  void child.exited.then(code => readyReject(new Error(`server stopped (${code}): ${startup}`)));
  const timeout = setTimeout(() => readyReject(new Error(`server startup timed out: ${startup}`)), 30_000);
  try {
    const origin = await ready;
    clearTimeout(timeout);
    await run(origin);
  } finally {
    clearTimeout(timeout);
    child.kill('SIGTERM');
    await child.exited;
    await drain;
    await stderr;
  }
}

describe('component specs visibility', () => {
  test('production shows Core\'s Design tokens and a component Specs tab', () => {
    expect(specsPublic).toBe(true);
    expect(componentSpecsPublic).toBe(true);
    expect(isSpecsPath('/core/design-tokens/')).toBe(true);
    expect(isSpecsPath('/specs/')).toBe(true);
    expect(isComponentSpecsPath('/components/button/specs/')).toBe(true);
    expect(isSpecsPath('/components/button/specs/')).toBe(true);
    expect(isHiddenPath('/core/design-tokens/')).toBe(false);
    expect(isHiddenPath('/core/design-tokens/reference/')).toBe(false);
    expect(isHiddenPath('/components/button/specs/')).toBe(false);
    expect(isHiddenPath('/components/button/')).toBe(false);
  });

  test('a component with specs on a next-mode server shows the Specs tab and answers 200 without extra noindex', async () => {
    await withServer({ MD3_PREVIEW: 'next', MD3_LIVE_RELOAD_PORT: undefined }, async origin => {
      const component = await fetch(`${origin}/components/button/`);
      expect(component.status).toBe(200);
      const componentHtml = await component.text();
      expect(componentHtml).toContain('href="/components/button/specs/"');
      const specs = await fetch(`${origin}/components/button/specs/`);
      expect(specs.status).toBe(200);
      expect(specs.headers.get('X-Robots-Tag')).toBe('noindex');
      const specsHtml = await specs.text();
      expect(specsHtml).not.toContain('<meta name="robots" content="noindex" />');
      expect(specsHtml).toContain('href="/components/button/specs/"');
      expect(specsHtml).toContain('href="/core/design-tokens/"');
      const section = await fetch(`${origin}/core/design-tokens/`);
      expect(section.status).toBe(200);
      expect(await section.text()).not.toContain('<meta name="robots" content="noindex" />');
    });
  }, 60_000);

  test('the stable server shows a component\'s Specs tab, and Design tokens in Core\'s menu, its search and its sitemap', async () => {
    await withServer({ MD3_PREVIEW: undefined, MD3_LIVE_RELOAD_PORT: undefined }, async origin => {
      const componentHtml = await (await fetch(`${origin}/components/button/`)).text();
      expect(componentHtml).toContain('href="/components/button/specs/"');
      const specs = await fetch(`${origin}/components/button/specs/`);
      expect(specs.status).toBe(200);
      const specsHtml = await specs.text();
      expect(specsHtml).not.toContain('<meta name="robots" content="noindex" />');
      expect(specsHtml).toContain('href="/core/design-tokens/"');
      const [core, sitemap, search] = await Promise.all(['/core/', '/sitemap.xml', '/api/search?q=design+tokens'].map(async path => (await fetch(`${origin}${path}`)).text()));
      for (const path of ['/core/design-tokens/', '/core/design-tokens/reference/', '/core/design-tokens/coverage/']) {
        expect(core).toContain(`href="${path}"`);
        expect(sitemap).toContain(`<loc>https://md3.io${path}</loc>`);
        expect(search).toContain(`"${path}"`);
        const page = await fetch(`${origin}${path}`);
        expect(page.status).toBe(200);
        expect(await page.text()).not.toContain('<meta name="robots" content="noindex" />');
      }
    });
  }, 60_000);

  test('the layout builder is under bun run dev, and nowhere on next or the stable server', async () => {
    const layout = encodeURIComponent(JSON.stringify(startOf('list-detail', ids())));
    const addresses = ['/core/layout/builder/', `/api/layout/?layout=${layout}`, `/api/layout-code/?layout=${layout}`];
    await withServer({ MD3_PREVIEW: undefined, MD3_LIVE_RELOAD_PORT: '4301' }, async origin => {
      for (const address of addresses) expect((await fetch(origin + address)).status, address).toBe(200);
      for (const asked of ['', '?layout=', '?layout=%7B', '?layout=null', `?layout=${'x'.repeat(13_000)}`]) expect((await fetch(`${origin}/api/layout/${asked}`)).status).toBe(400);
      expect(await (await fetch(`${origin}/core/`)).text()).toContain('href="/core/layout/builder/"');
    });
    for (const site of ['next', undefined]) await withServer({ MD3_PREVIEW: site, MD3_LIVE_RELOAD_PORT: undefined, MD3_BUILDER: undefined }, async origin => {
      for (const address of addresses) expect((await fetch(origin + address)).status, address).toBe(404);
      for (const address of ['/core/', '/core/layout/', '/sitemap.xml', '/llms.txt', '/api/search?q=builder']) expect(await (await fetch(origin + address)).text(), address).not.toContain('layout/builder');
    });
  }, 60_000);

  test('a component Specs page under bun run dev still links to every component', async () => {
    await withServer({ MD3_PREVIEW: undefined, MD3_LIVE_RELOAD_PORT: '4301' }, async origin => {
      const specs = await fetch(`${origin}/components/button/specs/`);
      expect(specs.status).toBe(200);
      expect(await specs.text()).toContain('href="/core/design-tokens/"');
    });
  }, 60_000);
});
