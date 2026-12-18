// Talk to the test process while running the real server entry point.
type Command = { tags: { latest?: string; next?: string } | null } | 'refresh';
let answer: ((response: Response) => void) | undefined;
let refresh: (() => unknown) | undefined;

const originalFetch = globalThis.fetch;
globalThis.fetch = Object.assign(async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
  // The preview's build (releases.ts, refreshPreviewBuild): a page without a marker, so these tests see npm's tags.
  if (String(input).startsWith('https://next.md3.io/')) return new Response('<!doctype html><html><head></head></html>', { headers: { 'Content-Type': 'text/html' } });
  if (String(input) !== 'https://registry.npmjs.org/-/package/material/dist-tags') return originalFetch(input, init);
  const pending = Promise.withResolvers<Response>();
  answer = pending.resolve;
  process.send!('dist-tags');
  return pending.promise;
}, { preconnect: originalFetch.preconnect });

const originalServe = Bun.serve;
Bun.serve = ((options: Parameters<typeof Bun.serve>[0]) => {
  const server = originalServe(options);
  process.send!({ origin: server.url.origin });
  return server;
}) as typeof Bun.serve;

const originalInterval = globalThis.setInterval;
globalThis.setInterval = ((callback: () => unknown, delay: number, ...args: unknown[]) => {
  if (delay === 600_000) {
    refresh = callback;
    return originalInterval(() => {}, delay);
  }
  return originalInterval(callback, delay, ...args);
}) as typeof setInterval;

process.on('message', async (command: Command) => {
  if (command === 'refresh') {
    if (!refresh) throw new Error('The server did not schedule its release refresh.');
    await refresh();
    process.send!('refreshed');
  } else {
    if (!answer) throw new Error('The server did not request release tags.');
    answer(command.tags ? Response.json(command.tags) : new Response(null, { status: 503 }));
    answer = undefined;
  }
});
