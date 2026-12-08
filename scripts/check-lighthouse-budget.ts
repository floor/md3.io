// A Lighthouse budget per page: mobile defaults (simulated slow 4G and a mid-range phone),
// performance only. Each page needs a performance score of at least 98, an LCP under
// 1.5 s and a CLS under 0.05. The pages are the home page, the section pages and every
// public component Overview, from the sitemap's own list.
//
// The caller builds first (`bun run build`). The script serves the built site with the
// production request handler in its own process, on a free loopback port, compressed as
// md3.io's visitors receive it (brotli, else gzip): Lighthouse's simulation times each
// download by its transfer size, and the bare server sends text uncompressed.
//
// One run per page; a page over budget runs up to twice more and keeps its best run.
// Every run is printed, then a markdown table. `--report` prints and exits 0; without
// it any page over budget exits 1. Paths after the flags check only those pages:
//   bun scripts/check-lighthouse-budget.ts --report /components/button/
// Chrome is Playwright's Chromium, headless; CHROME_PATH overrides it. BASE_URL checks a
// running site instead (BASE_URL=https://md3.io compares with production).
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const root = resolve(import.meta.dir, '..');

/** The site process: the production handler behind the compression a visitor gets. */
async function serve(port: number) {
  const { handleRequest } = await import('../server');
  const COMPRESSIBLE = /^(text\/|application\/(javascript|json|xml|manifest\+json)|image\/svg\+xml)/;
  Bun.serve({
    port,
    hostname: '127.0.0.1',
    async fetch(request) {
      const response = await handleRequest(request);
      const type = response.headers.get('content-type') ?? '';
      const accepts = request.headers.get('accept-encoding') ?? '';
      if (request.method === 'HEAD' || !response.body || response.headers.has('content-encoding') || !COMPRESSIBLE.test(type)) return response;
      const encoding = /\bbr\b/.test(accepts) ? 'br' : /\bgzip\b/.test(accepts) ? 'gzip' : null;
      if (!encoding) return response;
      const body = new Uint8Array(await response.arrayBuffer());
      const compressed = encoding === 'br' ? brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : gzipSync(body);
      const headers = new Headers(response.headers);
      headers.set('content-encoding', encoding);
      // The original length is the uncompressed body. Lighthouse times the encoded bytes.
      headers.set('content-length', String(compressed.byteLength));
      const vary = headers.get('vary');
      if (!vary) headers.set('vary', 'accept-encoding');
      else if (!/accept-encoding/i.test(vary)) headers.set('vary', `${vary}, accept-encoding`);
      return new Response(compressed, { status: response.status, statusText: response.statusText, headers });
    },
  });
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

async function freePort(): Promise<number> {
  const probe = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response() });
  const port = probe.port!;
  probe.stop(true);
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

    const port = await freePort();
    const env: Record<string, string | undefined> = { ...process.env, NODE_ENV: 'production' };
    delete env.MD3_LIVE_RELOAD_PORT;
    site = process.env.BASE_URL ? null : Bun.spawn(['bun', import.meta.path, '--serve', String(port)], { cwd: root, env, stdout: 'inherit', stderr: 'inherit' });
    const base = (process.env.BASE_URL ?? `http://127.0.0.1:${port}`).replace(/\/$/, '');
    const started = performance.now();
    let measured = '';
    try {
      for (let waited = 0; site && !(await fetch(`${base}/robots.txt`).then(response => response.ok, () => false)); waited += 250) {
        if (site.exitCode !== null) throw new Error(`The site exited with code ${site.exitCode}`);
        if (waited > 60_000) throw new Error('The site did not start within 60 s');
        await Bun.sleep(250);
      }

      async function lighthouseRun(path: string): Promise<Run> {
        const chrome = await chromeLauncher.launch({ chromePath, chromeFlags: ['--headless=new', '--no-sandbox'], logLevel: 'error' });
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
        const warm = await fetch(base + path);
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
  if (process.argv[2] === '--serve') await serve(Number(process.argv[3]));
  else process.exit(await main());
}
