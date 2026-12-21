// The site's answers in one release state: `stable` is md3.io, `next` is next.md3.io (MD3_PREVIEW=next). The state is
// read once, when src/shared/visibility.ts loads, so each state runs in its own process.
import { resolve } from 'node:path';

export type SiteAnswer = { status: number; type: string; body: string };

export function siteAnswers(state: 'stable' | 'next', paths: string[]): Record<string, SiteAnswer> {
  const env: Record<string, string | undefined> = { ...process.env, MD3_PREVIEW: state === 'next' ? 'next' : undefined, MD3_LIVE_RELOAD_PORT: undefined };
  const program = `
    // The preview asks npm for a publish date at startup; the tests do not need the network.
    globalThis.fetch = async () => new Response('', { status: 503 });
    const { handleRequest } = await import('./server.ts');
    const answers = {};
    for (const path of ${JSON.stringify(paths)}) {
      const response = await handleRequest(new Request('http://localhost' + path));
      answers[path] = { status: response.status, type: response.headers.get('content-type') ?? '', body: await response.text() };
    }
    await Bun.write(Bun.stdout, '\\nANSWERS' + JSON.stringify(answers));
    process.exit(0);`;
  const result = Bun.spawnSync([process.execPath, '--eval', program], { cwd: resolve(import.meta.dir, '..'), env, stdout: 'pipe', stderr: 'pipe' });
  const output = result.stdout.toString();
  const at = output.lastIndexOf('\nANSWERS');
  if (result.exitCode !== 0 || at < 0) throw new Error(`The ${state} site did not answer (${result.exitCode}): ${result.stderr.toString().slice(-2000)}`);
  return JSON.parse(output.slice(at + '\nANSWERS'.length));
}
