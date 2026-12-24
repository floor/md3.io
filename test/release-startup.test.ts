import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The release this checkout is built with: production's Stable, whatever npm's latest says (OD-20261224-02).
const installed = (JSON.parse(readFileSync(new URL('../node_modules/material/package.json', import.meta.url), 'utf8')) as { version: string }).version;

type ServerEvent = 'dist-tags' | 'refreshed' | { origin: string };

function releaseServer() {
  let events!: ReadableStreamDefaultController<ServerEvent>;
  const messages = new ReadableStream<ServerEvent>({ start(controller) { events = controller; } }).getReader();
  const child = Bun.spawn([process.execPath, '--preload', './test/fixtures/release-server-preload.ts', './server.ts'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, HOST: '127.0.0.1', PORT: '0', MD3_PREVIEW: undefined, MD3_LIVE_RELOAD_PORT: undefined },
    stdout: 'ignore',
    stderr: 'inherit',
    ipc(message: ServerEvent) { events.enqueue(message); },
    onExit() { events.close(); },
  });
  const next = async () => {
    const { value, done } = await messages.read();
    if (done) throw new Error('The server exited before the expected startup or refresh event.');
    return value;
  };
  return {
    next,
    async origin() {
      const bound = await next();
      if (typeof bound === 'string') throw new Error(`Expected the server to listen, got ${bound}.`);
      return bound.origin;
    },
    async refresh(tags: { latest?: string; next?: string } | null) {
      child.send('refresh');
      expect(await next()).toBe('dist-tags');
      child.send({ tags });
      expect(await next()).toBe('refreshed');
    },
    answer(tags: { latest?: string; next?: string } | null) { child.send({ tags }); },
    async close() {
      child.kill();
      await child.exited;
    },
  };
}

async function html(origin: string, path: string): Promise<string> {
  const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(3000) });
  expect(response.status).toBe(200);
  return response.text();
}

test('the first HTML response has release versions and cached pages follow changed tags', async () => {
  const server = releaseServer();
  try {
    expect(await server.next()).toBe('dist-tags');
    // npm's latest leads the release production is built with: Stable still names production's.
    server.answer({ latest: '99.18.4', next: '99.19.0-next.1' });
    const origin = await server.origin();
    for (const path of ['/', '/components/button/']) {
      const first = await html(origin, path);
      expect(first).toContain(`aria-label="Stable ${installed}"`);
      expect(first).not.toContain('aria-label="Stable 99.18.4"');
      expect(first).toContain(`<meta name="md3-release" content="material ${installed}">`);
      expect(first).toContain('aria-label="Preview 99.19.0-next.1"');
    }

    await server.refresh({ latest: '99.18.4', next: '99.19.0-next.2' });
    for (const path of ['/', '/components/button/']) {
      const refreshed = await html(origin, path);
      expect(refreshed).toContain('aria-label="Preview 99.19.0-next.2"');
      expect(refreshed).not.toContain('aria-label="Preview 99.19.0-next.1"');
    }

    await server.refresh(null);
    expect(await html(origin, '/components/switch/')).toContain('aria-label="Preview 99.19.0-next.2"');
  } finally { await server.close(); }
}, 15_000);

test('the server starts when npm fails and repairs fallback HTML after a successful refresh', async () => {
  const server = releaseServer();
  try {
    expect(await server.next()).toBe('dist-tags');
    server.answer(null);
    const origin = await server.origin();
    expect(await html(origin, '/')).toContain('aria-label="Preview"');
    // Ahead of the installed release, whatever it is: a preview behind Stable shows no number.
    await server.refresh({ next: '99.19.0-next.1' });
    expect(await html(origin, '/')).toContain('aria-label="Preview 99.19.0-next.1"');
  } finally { await server.close(); }
}, 15_000);
