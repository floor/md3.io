// Talk to the test process while running the real server entry point.
type Command = { tags: { latest?: string; next?: string } | null } | { preview: string | null } | 'refresh';
let answer: ((response: Response) => void) | undefined;
let previewAnswer: ((response: Response) => void) | undefined;
let refresh: (() => unknown) | undefined;

const originalFetch = globalThis.fetch;
globalThis.fetch = Object.assign(async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
  if (String(input) === 'https://registry.npmjs.org/material') return Response.json({});
  if (String(input) === 'https://next.md3.io/') {
    if (process.env.MD3_PREVIEW === 'next') {
      process.send!('preview');
      throw new Error('Preview must use its own metadata');
    }
    const pending = Promise.withResolvers<Response>();
    previewAnswer = pending.resolve;
    process.send!('preview');
    return pending.promise;
  }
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
  } else if ('preview' in command) {
    if (!previewAnswer) throw new Error('The server did not request the preview marker.');
    previewAnswer(command.preview === null ? new Response(null, { status: 503 }) : new Response(command.preview));
    previewAnswer = undefined;
    // Let the background parser and cache invalidation finish before notifying the parent.
    await new Promise(resolve => setImmediate(resolve));
    process.send!('preview-answered');
  } else {
    if (!answer) throw new Error('The server did not request release tags.');
    answer(command.tags ? Response.json(command.tags) : new Response(null, { status: 503 }));
    answer = undefined;
  }
});
