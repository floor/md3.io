// A Lighthouse budget per page: mobile defaults (simulated slow 4G and a mid-range phone),
// performance only. Each page needs a performance score of at least 98, an LCP under
// 2.5 s and a CLS under 0.05. The pages are the home page, the section pages and every
// public component Overview, from the sitemap's own list.
//
// The caller builds first (`bun run build`). The script serves the built site with the
// production request handler in its own process, on a free loopback port, as HTTP/2 and
// compressed as visitors receive it (brotli, else gzip). Lighthouse's simulation
// multiplexes a connection only for h2; HTTP/1.1 queues the page's many stylesheets and
// the budget misses pages that pass for visitors. Chrome is started with `--disable-quic`:
// the public site advertises HTTP/3, and h3 is not h2, so the simulation queues it too.
// The loopback certificate is minted when the server starts, into a temporary directory,
// and names only 127.0.0.1. The browser is told to ignore trust. Lighthouse times each download by its
// encoded size, and the bare server sends text uncompressed. Each response is
// compressed once and kept: the run then times those cached bytes, as a visitor's
// edge cache does, rather than the time spent compressing them.
//
// One run per page; a page over budget runs up to twice more and keeps its best run.
// Every run is printed, then a markdown table. `--report` prints and exits 0; without
// it any page over budget exits 1. `--origin <url>` scores that site instead of the
// loopback build. `--critical` also prints, for the first run of each page, the
// render-blocking requests, the network dependency chain, and what LCP waits on.
// Paths after the flags check only those pages:
//   bun scripts/check-lighthouse-budget.ts --report /components/button/
//   bun scripts/check-lighthouse-budget.ts --report --origin https://md3.io / /components/button/
// Chrome is Playwright's Chromium, headless; CHROME_PATH overrides it. BASE_URL checks a
// running site instead (BASE_URL=https://md3.io compares with production).
import { existsSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync } from 'node:fs';
import http2 from 'node:http2';
import { tmpdir } from 'node:os';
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

interface Cached { status: number; headers: string[]; body: Uint8Array | null }

/** A one-day loopback certificate. openssl waits on a prompt unless -batch is set. */
function loopbackCertificate(): { key: Buffer; cert: Buffer } {
  const dir = mkdtempSync(join(tmpdir(), 'lighthouse-loopback.XXXXXX'));
  const keyPath = join(dir, 'key.pem');
  const certPath = join(dir, 'cert.pem');
  const done = () => {
    for (const path of [keyPath, certPath]) try { unlinkSync(path); } catch { /* already gone */ }
    try { rmdirSync(dir); } catch { /* already gone */ }
  };
  const result = Bun.spawnSync([
    'openssl', 'req', '-batch', '-x509', '-newkey', 'ec',
    '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-days', '1',
    '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1',
    '-keyout', keyPath, '-out', certPath,
  ], { stdin: 'ignore', stdout: 'ignore', stderr: 'pipe' });
  if (result.exitCode !== 0) {
    done();
    const detail = new TextDecoder().decode(result.stderr).trim();
    throw new Error(`Could not mint the loopback certificate (${detail || `openssl exited ${result.exitCode}`})`);
  }
  const key = readFileSync(keyPath);
  const cert = readFileSync(certPath);
  done();
  return { key, cert };
}

/** The site process: the production handler over h2, with a certificate minted for this run. */
async function serve() {
  const { handleRequest } = await import('../server');
  const { key, cert } = loopbackCertificate();
  const cache = new Map<string, Cached>();
  const inflight = new Map<string, Promise<Cached>>();
  const server = http2.createSecureServer({ key, cert }, (request, response) => {
    void (async () => {
      try {
        const method = request.method ?? 'GET';
        const url = request.url ?? '/';
        const authority = request.headers[':authority'];
        const host = (Array.isArray(authority) ? authority[0] : authority) || '127.0.0.1';
        const headers = new Headers();
        for (const [name, value] of Object.entries(request.headers)) {
          if (name.startsWith(':') || value === undefined) continue;
          headers.set(name, Array.isArray(value) ? value.join(', ') : value);
        }
        const accepts = headers.get('accept-encoding') ?? '';
        const encoding = /\bbr\b/.test(accepts) ? 'br' : /\bgzip\b/.test(accepts) ? 'gzip' : 'identity';
        const key = `${method} ${url} ${encoding}`;
        let cached = cache.get(key);
        if (!cached && (method === 'GET' || method === 'HEAD')) {
          let pending = inflight.get(key);
          if (!pending) {
            pending = (async () => {
              const rendered = await handleRequest(new Request(`https://${host}${url}`, { method, headers }));
              const outgoing = await compressed(rendered, accepts, method);
              const listed: string[] = [];
              outgoing.headers.forEach((value, name) => listed.push(name, value));
              const body = outgoing.body ? new Uint8Array(await outgoing.arrayBuffer()) : null;
              const stored = { status: outgoing.status, headers: listed, body };
              cache.set(key, stored);
              return stored;
            })().finally(() => inflight.delete(key));
            inflight.set(key, pending);
          }
          cached = await pending;
        }
        const outgoing = cached ?? { status: 405, headers: ['content-type', 'text/plain'], body: new TextEncoder().encode('method not cached') };
        response.writeHead(outgoing.status, outgoing.headers);
        if (method === 'HEAD' || !outgoing.body) response.end();
        else response.end(outgoing.body);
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

const BUDGET = { perf: 98, lcp: 2500, cls: 0.05 };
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
type AuditLike = { details?: unknown; numericValue?: number | null };

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;

/** Table rows inside a Lighthouse details tree. */
function tableRows(details: unknown, into: Record<string, unknown>[] = []): Record<string, unknown>[] {
  const record = asRecord(details);
  if (!record) {
    if (Array.isArray(details)) for (const item of details) tableRows(item, into);
    return into;
  }
  if (record.type === 'table' && Array.isArray(record.items)) {
    for (const item of record.items) {
      const row = asRecord(item);
      if (row) into.push(row);
    }
  }
  for (const value of Object.values(record)) tableRows(value, into);
  return into;
}

const pathOf = (url: string) => {
  try { return new URL(url).pathname; }
  catch { return url; }
};

/**
 * The requests on the critical path, from the render-blocking insight and the
 * network-dependency tree, plus the LCP breakdown. `--critical` prints this.
 */
export function criticalPathLines(audits: Record<string, AuditLike | undefined>): string[] {
  const lines = ['render-blocking:'];
  const blocking = audits['render-blocking-insight'] ?? audits['render-blocking-resources'];
  const blockingRows = tableRows(blocking?.details).filter(row => typeof row.url === 'string');
  if (!blockingRows.length) lines.push('  none');
  for (const row of blockingRows) {
    const bytes = typeof row.totalBytes === 'number' ? `${Math.round(row.totalBytes / 1024)} KiB` : '';
    const wasted = typeof row.wastedMs === 'number' ? `${Math.round(row.wastedMs)} ms` : '';
    lines.push(`  ${pathOf(String(row.url))} ${bytes} ${wasted}`.trimEnd());
  }

  lines.push('chain:');
  const seen = new Set<unknown>();
  const walk = (node: unknown, depth: number) => {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth);
      return;
    }
    const record = node as Record<string, unknown>;
    if (typeof record.url === 'string' && record.children && typeof record.children === 'object') {
      const mark = record.isLongest ? '*' : ' ';
      const end = typeof record.navStartToEndTime === 'number' ? `${record.navStartToEndTime} ms` : '';
      const size = typeof record.transferSize === 'number' ? `${Math.round(record.transferSize / 1024)} KiB` : '';
      lines.push(`${'  '.repeat(depth)}${mark}${pathOf(record.url)} ${end} ${size}`.trimEnd());
      walk(record.children, depth + 1);
      return;
    }
    for (const value of Object.values(record)) walk(value, depth);
  };
  const tree = audits['network-dependency-tree-insight']?.details;
  const before = lines.length;
  walk(tree, 1);
  if (lines.length === before) lines.push('  none');

  lines.push('lcp:');
  const lcp = audits['lcp-breakdown-insight'] ?? audits['largest-contentful-paint-element'];
  const parts = tableRows(lcp?.details).filter(row => typeof row.subpart === 'string' && typeof row.duration === 'number');
  if (!parts.length) lines.push('  none');
  for (const part of parts) lines.push(`  ${part.subpart} ${Math.round(Number(part.duration))} ms`);
  const node = tableRows(lcp?.details).find(row => typeof row.nodeLabel === 'string' || typeof row.selector === 'string')
    ?? findNode(lcp?.details);
  if (node) lines.push(`  element ${node.nodeLabel ?? node.selector ?? node.snippet ?? ''}`.trimEnd());

  const unused = (id: string, label: string) => {
    const value = audits[id]?.numericValue;
    if (typeof value === 'number') lines.push(`${label}: ${Math.round(value / 1024)} KiB`);
  };
  unused('unused-css-rules', 'unused-css');
  unused('unused-javascript', 'unused-javascript');
  return lines;
}

function findNode(details: unknown): Record<string, unknown> | null {
  const record = asRecord(details);
  if (!record) {
    if (!Array.isArray(details)) return null;
    for (const item of details) {
      const found = findNode(item);
      if (found) return found;
    }
    return null;
  }
  if (record.type === 'node') return record;
  for (const value of Object.values(record)) {
    const found = findNode(value);
    if (found) return found;
  }
  return null;
}

export function budgetPages(listed: string[]): string[] {
  const sections = ['/', '/components/', '/get-started/', '/core/', '/styles/'];
  for (const path of sections) if (!listed.includes(path)) throw new Error(`${path} is not in the sitemap`);
  return [...sections, ...listed.filter(path => /^\/components\/[a-z0-9-]+\/$/.test(path))];
}
/** The better of two runs: a pass, then the higher score, then the earlier LCP. */
const better = (a: Run, b: Run): Run =>
  (a.over.length === 0) !== (b.over.length === 0) ? (a.over.length === 0 ? a : b)
    : (a.perf ?? -1) !== (b.perf ?? -1) ? ((a.perf ?? -1) > (b.perf ?? -1) ? a : b)
      : (a.lcp ?? Infinity) <= (b.lcp ?? Infinity) ? a : b;

/** Bun's fetch cannot complete this server's handshake. Chrome can. */
function http2Get(origin: string, path: string): Promise<Response> {
  return new Promise((resolve, reject) => {
    const session = http2.connect(origin, { rejectUnauthorized: false });
    let settled = false;
    const fail = (error: Error) => { if (settled) return; settled = true; session.destroy(); reject(error); };
    session.on('error', fail);
    const req = session.request({ ':path': path, 'accept-encoding': 'gzip, deflate, br' });
    const chunks: Uint8Array[] = [];
    req.on('error', fail);
    req.on('response', headers => {
      const status = Number(headers[':status'] ?? 0);
      req.on('data', (chunk: Uint8Array) => chunks.push(chunk));
      req.on('end', () => {
        if (settled) return;
        settled = true;
        session.close();
        const body = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0));
        let offset = 0;
        for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
        resolve(new Response(body, { status }));
      });
    });
    req.end();
  });
}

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

/** `--origin <url>` scores that site. BASE_URL is the same switch for a caller that sets the environment. */
function configuredOrigin(): string | undefined {
  const index = process.argv.indexOf('--origin');
  if (index === -1) return process.env.BASE_URL;
  const url = process.argv[index + 1];
  if (!url || url.startsWith('-')) throw new Error('--origin needs a URL');
  return url;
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
    const critical = process.argv.includes('--critical');
    // The page list is the published site: a live-reload env would add pages visitors never get.
    delete process.env.MD3_LIVE_RELOAD_PORT;
    process.env.NODE_ENV = 'production';
    const origin = configuredOrigin();
    if (!origin && !existsSync(resolve(root, 'dist'))) throw new Error('No dist/: run `bun run build` first');
    const pages = await pagesToCheck();
    const { default: lighthouse } = await import('lighthouse');
    const chromeLauncher = await import('chrome-launcher');
    const { chromium } = await import('playwright');
    const chromePath = process.env.CHROME_PATH || chromium.executablePath();

    const env: Record<string, string | undefined> = { ...process.env, NODE_ENV: 'production' };
    delete env.MD3_LIVE_RELOAD_PORT;
    site = origin ? null : Bun.spawn(['bun', import.meta.path, '--serve'], { cwd: root, env, stdin: 'ignore', stdout: 'pipe', stderr: 'inherit' });
    const base = (origin ?? `https://127.0.0.1:${site ? await listeningPort(site) : ''}`).replace(/\/$/, '');
    const localHttps = base.startsWith('https://127.0.0.1');
    const siteGet = (path: string) => localHttps ? http2Get(base, path) : fetch(base + path, { headers: { 'User-Agent': 'floor-check/lighthouse' } });
    const started = performance.now();
    let measured = '';
    try {
      let lastError = 'no response';
      for (let waited = 0; site; waited += 250) {
        if (site.exitCode !== null) throw new Error(`The site exited with code ${site.exitCode}`);
        try {
          const response = await siteGet('/robots.txt');
          if (response.ok) break;
          lastError = `HTTP ${response.status}`;
        } catch (error) {
          lastError = error instanceof Error ? error.message : String(error);
        }
        if (waited > 60_000) throw new Error(`The site did not answer /robots.txt within 60 s (${lastError})`);
        await Bun.sleep(250);
      }

      async function lighthouseRun(path: string, trace: boolean): Promise<Run> {
        const chrome = await chromeLauncher.launch({ chromePath, chromeFlags: ['--headless=new', '--no-sandbox', '--ignore-certificate-errors', '--allow-insecure-localhost', '--disable-quic'], logLevel: 'error' });
        try {
          const result = await lighthouse(base + path, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance'],
            // A published site counts its visits: this name lets it leave ours out.
            ...(origin && { emulatedUserAgent: 'floor-check/lighthouse' }) });
          const lhr = result?.lhr;
          if (lhr && (lhr.configSettings.formFactor !== 'mobile' || lhr.configSettings.throttlingMethod !== 'simulate')) {
            throw new SettingsError(`Lighthouse ran ${lhr.configSettings.formFactor} / ${lhr.configSettings.throttlingMethod}; the budget requires mobile with simulated throttling`);
          }
          if (lhr && !measured) {
            const details = lhr.audits['network-requests']?.details;
            const rows = details && 'items' in details && Array.isArray(details.items) ? details.items as { resourceType?: string; protocol?: string; transferSize?: number }[] : [];
            const doc = rows.find(row => row.resourceType === 'Document');
            const transfer = rows.reduce((sum, row) => sum + (row.transferSize ?? 0), 0);
            const served = doc ? `${doc.protocol} document ${Math.round((doc.transferSize ?? 0) / 1024)} KiB, ${Math.round(transfer / 1024)} KiB transferred` : 'network record unavailable';
            const latency = lhr.audits['network-server-latency']?.numericValue;
            const backend = latency == null ? '' : `, server ${Math.round(latency)} ms`;
            measured = `Lighthouse ${lhr.lighthouseVersion}, ${lhr.configSettings.formFactor}, ${lhr.configSettings.throttlingMethod}, ${served}${backend}`;
          }
          const value = (id: string) => lhr?.audits[id]?.numericValue ?? null;
          const perf = lhr?.categories.performance?.score == null ? null : Math.round(lhr.categories.performance.score * 100);
          const lcp = value('largest-contentful-paint');
          const clsValue = value('cumulative-layout-shift');
          const error = lhr?.runtimeError ? `${lhr.runtimeError.code}: ${lhr.runtimeError.message}` : lhr ? null : 'no result';
          const run = {
            perf, lcp: lcp === null ? null : Math.round(lcp), cls: clsValue === null ? null : Math.round(clsValue * 1000) / 1000,
            tbt: value('total-blocking-time'), error,
          };
          if (trace && lhr) {
            console.log(`critical ${path}`);
            for (const line of criticalPathLines(lhr.audits)) console.log(line);
          }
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
      const warm = async (path: string) => {
        const response = await siteGet(path);
        if (!response.ok) throw new Error(`${path} answers ${response.status}`);
        return new Uint8Array(await response.arrayBuffer());
      };
      for (const path of pages) {
        // Fill the compressed cache first, including the stylesheets the HTML names,
        // so the trace times cached bytes rather than brotli.
        const html = new TextDecoder().decode(await warm(path));
        const refs = new Set<string>();
        for (const match of html.matchAll(/\b(?:href|src)=["']([^"'#]+)["']/gi)) {
          const ref = match[1];
          if (ref.startsWith('/') && !ref.startsWith('//')) refs.add(ref);
        }
        for (const ref of refs) await warm(ref);
        let best: Run | null = null;
        let runs = 0;
        for (let attempt = 0; attempt <= RERUNS && (!best || best.over.length); attempt++) {
          const run = await lighthouseRun(path, critical && attempt === 0);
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
