// A Lighthouse budget per page: mobile defaults (simulated slow 4G and a mid-range phone),
// performance only. Each page needs a performance score of at least 98, an LCP under
// 1.5 s and a CLS under 0.05. The pages are the home page, the section pages and every
// public component Overview, from the sitemap's own list.
//
// The caller builds first (`bun run build`). The script serves the built site with the
// production request handler in its own process, on a free loopback port, as HTTP/2 and
// compressed as visitors receive it (brotli, else gzip). Lighthouse's simulation
// multiplexes a connection only for h2; HTTP/1.1 queues the page's many stylesheets and
// the budget misses pages that pass for visitors. The certificate is the committed
// loopback pair (CN 127.0.0.1 only): generating one at run time can block on entropy,
// and the browser is told to ignore trust. Lighthouse times each download by its
// encoded size, and the bare server sends text uncompressed.
//
// One run per page; a page over budget runs up to twice more and keeps its best run.
// Every run is printed, then a markdown table. `--report` prints and exits 0; without
// it any page over budget exits 1. Paths after the flags check only those pages:
//   bun scripts/check-lighthouse-budget.ts --report /components/button/
// Chrome is Playwright's Chromium, headless; CHROME_PATH overrides it. BASE_URL checks a
// running site instead (BASE_URL=https://md3.io compares with production).
import { existsSync, readFileSync } from 'node:fs';
import http2 from 'node:http2';
import { join, resolve } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const root = resolve(import.meta.dir, '..');

const COMPRESSIBLE = /^(text\/|application\/(javascript|json|xml|manifest\+json)|image\/svg\+xml)/;

/** The same bytes a visitor's brotli (else gzip) response carries. */
async function compressed(response: Response, accepts: string, method: string): Promise<Response> {
  const type = response.headers.get('content-type') ?? '';
  if (method === 'HEAD' || !response.body || response.headers.has('content-encoding') || !COMPRESSIBLE.test(type)) return response;
  const encoding = /\bbr\b/.test(accepts) ? 'br' : /\bgzip\b/.test(accepts) ? 'gzip' : null;
  if (!encoding) return response;
  const body = new Uint8Array(await response.arrayBuffer());
  const encoded = encoding === 'br' ? brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : gzipSync(body);
  const headers = new Headers(response.headers);
  headers.set('content-encoding', encoding);
  // The original length is the uncompressed body. Lighthouse times the encoded bytes.
  headers.set('content-length', String(encoded.byteLength));
  const vary = headers.get('vary');
  if (!vary) headers.set('vary', 'accept-encoding');
  else if (!/accept-encoding/i.test(vary)) headers.set('vary', `${vary}, accept-encoding`);
  return new Response(encoded, { status: response.status, statusText: response.statusText, headers });
}

/** The site process: the production handler over h2, with the committed loopback certificate. */
async function serve() {
  const { handleRequest } = await import('../server');
  const server = http2.createSecureServer({
    key: readFileSync(join(import.meta.dir, 'lighthouse-loopback.key')),
    cert: readFileSync(join(import.meta.dir, 'lighthouse-loopback.crt')),
  }, (request, response) => {
    void (async () => {
      try {
        const authority = request.headers[':authority'];
        const host = (Array.isArray(authority) ? authority[0] : authority) || '127.0.0.1';
        const headers = new Headers();
        for (const [name, value] of Object.entries(request.headers)) {
          if (name.startsWith(':') || value === undefined) continue;
          headers.set(name, Array.isArray(value) ? value.join(', ') : value);
        }
        const accepts = headers.get('accept-encoding') ?? '';
        const rendered = await handleRequest(new Request(`https://${host}${request.url}`, { method: request.method, headers }));
        const outgoing = await compressed(rendered, accepts, request.method ?? 'GET');
        const listed: string[] = [];
        outgoing.headers.forEach((value, name) => listed.push(name, value));
        response.writeHead(outgoing.status, listed);
        if (outgoing.body) response.end(new Uint8Array(await outgoing.arrayBuffer()));
        else response.end();
      } catch (error) {
        response.writeHead(500, { 'content-type': 'text/plain' });
        response.end(error instanceof Error ? error.message : String(error));
      }
    })();
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('The HTTP/2 server did not bind a port');
  console.log(`listening ${address.port}`);
}

interface Run { perf: number | null; lcp: number | null; cls: number | null; tbt: number | null; error: string | null; over: string[] }

const BUDGET = { perf: 98, lcp: 1500, cls: 0.05 };
const RERUNS = 2;

/** Lighthouse ran with something other than the mobile simulated defaults. */
class SettingsError extends Error {}

/**
 * What a sample misses. Performance is the displayed score (0–100). LCP and CLS are
 * rounded to the milliseconds and three decimals the table prints, so a row cannot
 * show a passing number that the budget then fails, or the reverse.
 */
export function budgetMisses(sample: { perf: number | null; lcp: number | null; cls: number | null; error?: string | null }): string[] {
  if (sample.error) return ['error'];
  const lcp = sample.lcp === null ? null : Math.round(sample.lcp);
  const cls = sample.cls === null ? null : Math.round(sample.cls * 1000) / 1000;
  const over: string[] = [];
  if (sample.perf === null || sample.perf < BUDGET.perf) over.push('perf');
  if (lcp === null || lcp >= BUDGET.lcp) over.push('LCP');
  if (cls === null || cls >= BUDGET.cls) over.push('CLS');
  return over;
}
/** The section pages, then every component Overview the sitemap lists. */
export function budgetPages(listed: string[]): string[] {
  const sections = ['/', '/components/', '/get-started/', '/develop/', '/styles/'];
  for (const path of sections) if (!listed.includes(path)) throw new Error(`${path} is not in the sitemap`);
  return [...sections, ...listed.filter(path => /^\/components\/[a-z0-9-]+\/$/.test(path))];
}
/** The better of two runs: a pass, then the higher score, then the earlier LCP. */
const better = (a: Run, b: Run): Run =>
  (a.over.length === 0) !== (b.over.length === 0) ? (a.over.length === 0 ? a : b)
    : (a.perf ?? -1) !== (b.perf ?? -1) ? ((a.perf ?? -1) > (b.perf ?? -1) ? a : b)
      : (a.lcp ?? Infinity) <= (b.lcp ?? Infinity) ? a : b;

const ms = (value: number | null) => value === null ? 'n/a' : `${Math.round(value)} ms`;
const cls = (value: number | null) => value === null ? 'n/a' : value.toFixed(3);
const verdict = (run: Run) => run.over.length === 0 ? 'pass' : `fail (${run.over.join(', ')})`;

/** The port the child prints once it is accepting connections. */
async function listeningPort(site: ReturnType<typeof Bun.spawn>): Promise<number> {
  const stdout = site.stdout;
  if (!stdout || typeof stdout === 'number') throw new Error('The site process has no output');
  const reader = stdout.getReader();
  const decoder = new TextDecoder();
  let text = '';
  const deadline = performance.now() + 120_000;
  while (!/^listening (\d+)/m.test(text)) {
    if (site.exitCode !== null) throw new Error(`The site exited with code ${site.exitCode} (${text.trim() || 'no output'})`);
    const remaining = deadline - performance.now();
    if (remaining <= 0) throw new Error('The site did not start within 120 s');
    const result = await Promise.race([
      reader.read().then(value => ({ kind: 'read' as const, value })),
      Bun.sleep(remaining).then(() => ({ kind: 'timeout' as const })),
    ]);
    if (result.kind === 'timeout') throw new Error('The site did not start within 120 s');
    if (result.value.done) break;
    text += decoder.decode(result.value.value, { stream: true });
  }
  void (async () => { try { while (!(await reader.read()).done) {} } catch { /* the child has nothing else to say */ } })();
  const port = Number(/^listening (\d+)/m.exec(text)?.[1]);
  if (!port) throw new Error(`The site did not report a port (${text.trim() || 'no output'})`);
  return port;
}

async function pagesToCheck(): Promise<string[]> {
  const asked = process.argv.slice(2).filter(arg => arg.startsWith('/'));
  if (asked.length) return asked;
  const { sitemapPages } = await import('../src/server/seo');
  return budgetPages(sitemapPages().map(page => page.path));
}

async function main(): Promise<number> {
  let exitCode = 0;
  let site: ReturnType<typeof Bun.spawn> | null = null;
  try {
    const report = process.argv.includes('--report');
    // The page list is the published site: a live-reload env would add pages visitors never get.
    delete process.env.MD3_LIVE_RELOAD_PORT;
    process.env.NODE_ENV = 'production';
    if (!process.env.BASE_URL && !existsSync(resolve(root, 'dist'))) throw new Error('No dist/: run `bun run build` first');
    const pages = await pagesToCheck();
    const { default: lighthouse } = await import('lighthouse');
    const chromeLauncher = await import('chrome-launcher');
    const { chromium } = await import('playwright');
    const chromePath = process.env.CHROME_PATH || chromium.executablePath();

    const env: Record<string, string | undefined> = { ...process.env, NODE_ENV: 'production' };
    delete env.MD3_LIVE_RELOAD_PORT;
    site = process.env.BASE_URL ? null : Bun.spawn(['bun', import.meta.path, '--serve'], { cwd: root, env, stdin: 'ignore', stdout: 'pipe', stderr: 'inherit' });
    const base = (process.env.BASE_URL ?? `https://127.0.0.1:${site ? await listeningPort(site) : ''}`).replace(/\/$/, '');
    const localHttps = base.startsWith('https://127.0.0.1');
    const siteGet = (path: string) => fetch(base + path, localHttps ? { tls: { rejectUnauthorized: false } } : {});
    const started = performance.now();
    let measured = '';
    try {
      for (let waited = 0; site && !(await siteGet('/robots.txt').then(response => response.ok, () => false)); waited += 250) {
        if (site.exitCode !== null) throw new Error(`The site exited with code ${site.exitCode}`);
        if (waited > 60_000) throw new Error('The site did not start within 60 s');
        await Bun.sleep(250);
      }

      async function lighthouseRun(path: string): Promise<Run> {
        const chrome = await chromeLauncher.launch({ chromePath, chromeFlags: ['--headless=new', '--no-sandbox', '--ignore-certificate-errors', '--allow-insecure-localhost'], logLevel: 'error' });
        try {
          const result = await lighthouse(base + path, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance'] });
          const lhr = result?.lhr;
          if (lhr && (lhr.configSettings.formFactor !== 'mobile' || lhr.configSettings.throttlingMethod !== 'simulate')) {
            throw new SettingsError(`Lighthouse ran ${lhr.configSettings.formFactor} / ${lhr.configSettings.throttlingMethod}; the budget requires mobile with simulated throttling`);
          }
          if (lhr && !measured) measured = `Lighthouse ${lhr.lighthouseVersion}, ${lhr.configSettings.formFactor}, ${lhr.configSettings.throttlingMethod}`;
          const value = (id: string) => lhr?.audits[id]?.numericValue ?? null;
          const perf = lhr?.categories.performance?.score == null ? null : Math.round(lhr.categories.performance.score * 100);
          const lcp = value('largest-contentful-paint');
          const clsValue = value('cumulative-layout-shift');
          const error = lhr?.runtimeError ? `${lhr.runtimeError.code}: ${lhr.runtimeError.message}` : lhr ? null : 'no result';
          const run = {
            perf, lcp: lcp === null ? null : Math.round(lcp), cls: clsValue === null ? null : Math.round(clsValue * 1000) / 1000,
            tbt: value('total-blocking-time'), error,
          };
          return { ...run, over: budgetMisses(run) };
        } catch (error) {
          if (error instanceof SettingsError) throw error;
          const run = { perf: null, lcp: null, cls: null, tbt: null, error: error instanceof Error ? error.message : String(error) };
          return { ...run, over: budgetMisses(run) };
        } finally {
          if (chrome.process.exitCode === null) {
            const exited = new Promise<void>(resolve => chrome.process.once('exit', () => resolve()));
            chrome.kill();
            await Promise.race([exited, Bun.sleep(5_000)]);
          } else chrome.kill();
        }
      }

      console.log(`Lighthouse budget: perf >= ${BUDGET.perf}, LCP < ${BUDGET.lcp} ms, CLS < ${BUDGET.cls}; ${pages.length} pages, mobile, simulated throttling`);
      const results: { path: string; best: Run; runs: number }[] = [];
      for (const path of pages) {
        // One request first, so the run meets a warm server, as visitors do.
        const warm = await siteGet(path);
        if (!warm.ok) throw new Error(`${path} answers ${warm.status}`);
        await warm.arrayBuffer();
        let best: Run | null = null;
        let runs = 0;
        for (let attempt = 0; attempt <= RERUNS && (!best || best.over.length); attempt++) {
          const run = await lighthouseRun(path);
          runs++;
          console.log(`${path} run ${runs}: perf ${run.perf ?? 'n/a'}, LCP ${ms(run.lcp)}, CLS ${cls(run.cls)}, TBT ${ms(run.tbt)}: ${verdict(run)}${run.error ? ` (${run.error})` : ''}`);
          best = best ? better(best, run) : run;
        }
        results.push({ path, best: best!, runs });
      }

      const seconds = Math.round((performance.now() - started) / 1000);
      const failing = results.filter(result => result.best.over.length);
      console.log('\n| Page | Perf | LCP | CLS | TBT | Runs | Result |\n| --- | --- | --- | --- | --- | --- | --- |');
      for (const { path, best, runs } of results) console.log(`| \`${path}\` | ${best.perf ?? 'n/a'} | ${ms(best.lcp)} | ${cls(best.cls)} | ${ms(best.tbt)} | ${runs} | ${verdict(best)} |`);
      console.log(`\n${results.length - failing.length} of ${results.length} pages within budget; ${Math.floor(seconds / 60)} min ${seconds % 60} s.${measured ? ` ${measured}.` : ''}`);
      if (failing.length) {
        console.log(`Over budget: ${failing.map(result => result.path).join(', ')}`);
        if (!report) exitCode = 1;
        else console.log('Report mode: not failing the run.');
      }
    } finally {
      if (site) {
        site.kill();
        await Promise.race([site.exited, Bun.sleep(5_000)]);
      }
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    exitCode = 1;
  }
  return exitCode;
}

if (import.meta.main) {
  if (process.argv[2] === '--serve') await serve();
  else process.exit(await main());
}
