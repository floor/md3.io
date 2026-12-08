import { describe, expect, test } from 'bun:test';
import { resolve } from 'node:path';
import { componentSpecsPublic, componentSpecsVisible, isComponentSpecsPath, isHiddenPath, isSpecsPath, specsPublic } from '../src/shared/visibility';

describe('component specs visibility', () => {
  test('is true under bun run dev', () => {
    expect(componentSpecsVisible({ MD3_LIVE_RELOAD_PORT: '4301' })).toBe(true);
  });

  test('is true on the next preview', () => {
    expect(componentSpecsVisible({ MD3_PREVIEW: 'next' })).toBe(true);
  });

  test('is false in production', () => {
    expect(componentSpecsVisible({})).toBe(false);
    expect(componentSpecsVisible({ MD3_PREVIEW: 'latest' })).toBe(false);
    expect(componentSpecsVisible({ MD3_LIVE_RELOAD_PORT: '' })).toBe(false);
  });

  test('production hides both the section and a component Specs tab', () => {
    expect(specsPublic).toBe(false);
    expect(componentSpecsPublic).toBe(false);
    expect(isSpecsPath('/specs/')).toBe(true);
    expect(isComponentSpecsPath('/components/button/specs/')).toBe(true);
    expect(isSpecsPath('/components/button/specs/')).toBe(true);
    expect(isHiddenPath('/specs/')).toBe(true);
    expect(isHiddenPath('/specs/matrix/')).toBe(true);
    expect(isHiddenPath('/components/button/specs/')).toBe(true);
    expect(isHiddenPath('/components/button/')).toBe(false);
  });

  test('a component with specs on a next-mode server shows the Specs tab and answers 200 without extra noindex', async () => {
    const root = resolve(import.meta.dir, '..');
    const env: Record<string, string | undefined> = { ...process.env, HOST: '127.0.0.1', PORT: '0', MD3_PREVIEW: 'next' };
    delete env.MD3_LIVE_RELOAD_PORT;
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
    void child.exited.then(code => readyReject(new Error(`next server stopped (${code}): ${startup}`)));
    const timeout = setTimeout(() => readyReject(new Error(`next server startup timed out: ${startup}`)), 30_000);
    try {
      const origin = await ready;
      clearTimeout(timeout);
      const component = await fetch(`${origin}/components/button/`);
      expect(component.status).toBe(200);
      const componentHtml = await component.text();
      expect(componentHtml).toContain('href="/components/button/specs/"');
      expect(componentHtml).not.toContain('value="/specs/"');
      const specs = await fetch(`${origin}/components/button/specs/`);
      expect(specs.status).toBe(200);
      expect(specs.headers.get('X-Robots-Tag')).toBe('noindex');
      const specsHtml = await specs.text();
      expect(specsHtml).not.toContain('<meta name="robots" content="noindex" />');
      expect(specsHtml).toContain('href="/components/button/specs/"');
      const section = await fetch(`${origin}/specs/`);
      expect(section.status).toBe(200);
      expect(await section.text()).toContain('<meta name="robots" content="noindex" />');
    } finally {
      clearTimeout(timeout);
      child.kill('SIGTERM');
      await child.exited;
      await drain;
      await stderr;
    }
  }, 60_000);
});
