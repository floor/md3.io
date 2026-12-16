import { expect, test } from 'bun:test';
import { fileURLToPath } from 'node:url';

type ServerEvent = 'dist-tags' | 'preview' | 'preview-answered' | 'refreshed' | { origin: string };

function releaseServer(mode?: 'next') {
  let events!: ReadableStreamDefaultController<ServerEvent>;
  const messages = new ReadableStream<ServerEvent>({ start(controller) { events = controller; } }).getReader();
  const child = Bun.spawn([process.execPath, '--preload', './test/fixtures/release-server-preload.ts', './server.ts'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, HOST: '127.0.0.1', PORT: '0', MD3_PREVIEW: mode, MD3_LIVE_RELOAD_PORT: undefined },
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
    async refresh(tags: { latest?: string; next?: string } | null, preview: string | null = null) {
      child.send('refresh');
      if (!mode) {
        expect(await next()).toBe('preview');
        child.send({ preview });
      }
      expect(await next()).toBe('dist-tags');
      child.send({ tags });
      if (mode) expect(await next()).toBe('refreshed');
      else expect([await next(), await next()].sort()).toEqual(['preview-answered', 'refreshed']);
    },
    async preview(body: string | null) {
      expect(await next()).toBe('preview');
      child.send({ preview: body });
      expect(await next()).toBe('preview-answered');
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
    server.answer({ latest: '3.18.4', next: '3.19.0-next.1' });
    const origin = await server.origin();
    for (const path of ['/', '/components/button/']) {
      const first = await html(origin, path);
      expect(first).toContain('aria-label="Stable 3.18.4"');
      expect(first).toContain('aria-label="Preview 3.19.0-next.1"');
    }

    await server.preview('<html>no marker</html>');
    await server.refresh({ latest: '3.18.4', next: '3.19.0-next.2' });
    for (const path of ['/', '/components/button/']) {
      const refreshed = await html(origin, path);
      expect(refreshed).toContain('aria-label="Preview 3.19.0-next.2"');
      expect(refreshed).not.toContain('aria-label="Preview 3.19.0-next.1"');
    }

    await server.refresh(null);
    expect(await html(origin, '/components/switch/')).toContain('aria-label="Preview 3.19.0-next.2"');
  } finally { await server.close(); }
}, 15_000);

test('the server starts when npm fails and repairs fallback HTML after a successful refresh', async () => {
  const server = releaseServer();
  try {
    expect(await server.next()).toBe('dist-tags');
    server.answer(null);
    const origin = await server.origin();
    expect(await html(origin, '/')).toContain('aria-label="Preview"');
    await server.preview(null);
    await server.refresh({ next: '3.19.0-next.1' });
    expect(await html(origin, '/')).toContain('aria-label="Preview 3.19.0-next.1"');
  } finally { await server.close(); }
}, 15_000);

const marker = (version: string) => `<meta name="md3-preview" content="material ${version}; next e0eff73c">`;

test('a pending preview does not delay listening, and its marker repairs cached toolbar labels', async () => {
  const server = releaseServer();
  try {
    expect(await server.next()).toBe('dist-tags');
    server.answer({ latest: '3.19.0', next: '3.20.0-next.8' });
    const origin = await server.origin();
    // The preview request is still unanswered when the first pages are cached.
    for (const path of ['/', '/components/button/']) {
      expect(await html(origin, path)).toContain('aria-label="Preview 3.20.0-next.8"');
    }
    await server.preview(marker('3.20.0+51270e57'));
    for (const path of ['/', '/components/button/']) {
      expect(await html(origin, path)).toContain('aria-label="Preview 3.20.0+51270e57"');
    }
    await server.refresh({ next: '3.20.0-next.9' }, null);
    expect(await html(origin, '/')).toContain('aria-label="Preview 3.20.0+51270e57"');
    await server.refresh({ next: '3.20.0-next.10' }, '<html>no marker</html>');
    expect(await html(origin, '/')).toContain('aria-label="Preview 3.20.0+51270e57"');
  } finally { await server.close(); }
}, 15_000);

test('the preview site uses its own loaded marker version without fetching itself', async () => {
  const server = releaseServer('next');
  try {
    expect(await server.next()).toBe('dist-tags');
    server.answer({ latest: '3.19.0', next: '3.20.0-next.8' });
    const origin = await server.origin();
    const first = await html(origin, '/');
    const version = /<meta name="md3-preview" content="material ([^;]+);/.exec(first)?.[1];
    expect(version).toBeDefined();
    expect(first).toContain(`aria-label="Preview ${version}"`);
    await server.refresh({ next: '3.20.0-next.9' });
    expect(await html(origin, '/')).toContain(`aria-label="Preview ${version}"`);
  } finally { await server.close(); }
}, 15_000);
