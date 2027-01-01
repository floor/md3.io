// Local dev: one loop that owns every rebuild and the server.
//
//   material/src changes     → build material, link any new dist files, build md3.io, then
//                              restart the server
//   bun.lock changes         → install (a new material version), build md3.io, then restart
//                              the server; the same at each start
//   src/client, src/shared,
//   icons change             → build md3.io, then restart the server
//   examples, styles, data   → build md3.io, then restart the server
//   server.ts, src/server,
//   docs                     → restart the server
//
// After a pass whose steps all succeeded and once the server answers, open pages reload.
//
// Steps run one at a time, and the server restarts only after its builds succeed. It
// used to run under `bun --watch`, which restarted it in the middle of material's build --
// material deletes dist and renames the new one in -- so it died on a missing module and,
// its watched files gone, never came back.
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync, renameSync, symlinkSync, unlinkSync, watch, watchFile } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { Subprocess } from 'bun';

const root = resolve(import.meta.dir, '..');

// A local material (2026-11-27): a .material-local file at the root, holding a material checkout's
// path, serves md3.io against that checkout's dist instead of npm's material, to try material fixes before they are released.
// node_modules/material becomes a link to the checkout, the npm copy waits beside it, and it comes back when dev
// stops; package.json and bun.lock do not change. The checkout is built by its own team (under their lock), never
// here: dev watches its dist and rebuilds md3.io when it changes.
const installed = resolve(root, 'node_modules/material');
const npmCopy = resolve(root, 'node_modules/.material-npm');
// A file, not an environment variable: pm2 keeps a process's environment across restarts, so a variable would outlive
// its test; the file is read at each start, and `bun run material:npm` removes it.
const switchFile = resolve(root, '.material-local');
const localPath = existsSync(switchFile) ? readFileSync(switchFile, 'utf8').trim() : '';
const localMaterial = localPath ? resolve(localPath) : null;
const restoreMaterial = () => {
  if (!existsSync(npmCopy)) return;
  if (lstatSync(installed, { throwIfNoEntry: false })?.isSymbolicLink()) unlinkSync(installed);
  renameSync(npmCopy, installed);
  console.log('material: back to the npm copy.');
};
if (localMaterial) {
  if (!existsSync(resolve(localMaterial, 'dist/index.js'))) throw new Error(`.material-local: ${localMaterial} has no dist: build the checkout first.`);
  restoreMaterial(); // a dev that did not stop cleanly left its link
  renameSync(installed, npmCopy);
  symlinkSync(localMaterial, installed, 'dir');
  const { version } = await Bun.file(resolve(localMaterial, 'package.json')).json() as { version: string };
  console.log(`material: the local checkout ${localMaterial} (${version}), not npm's.`);
} else restoreMaterial();
process.on('exit', () => { if (localMaterial) restoreMaterial(); });
// Bun links file:../material file by file; follow one link to find the checkout (npm's copy is its own root).
const mtrlRoot = dirname(realpathSync(resolve(root, 'node_modules/material/package.json')));
// material's sources are watched and built only when md3.io links a checkout the old way (file:../material).
const mtrlSources = !localMaterial && mtrlRoot !== installed && existsSync(resolve(mtrlRoot, 'src'));

type Step = 'mtrl' | 'link' | 'install' | 'site' | 'server';
const order: Step[] = ['mtrl', 'link', 'install', 'site', 'server'];
const pending = new Set<Step>();
let running = false;
let server: Subprocess | null = null;
let incoming: Subprocess | null = null;
const port = Number(process.env.PORT || 4300);
const liveReloadPort = Number(process.env.MD3_LIVE_RELOAD_PORT || 4309);
const encoder = new TextEncoder();
const browsers = new Set<ReadableStreamDefaultController<Uint8Array>>();

Bun.serve({
  port: liveReloadPort,
  hostname: '127.0.0.1',
  idleTimeout: 0,
  fetch() {
    let browser: ReadableStreamDefaultController<Uint8Array>;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        browser = controller;
        browsers.add(controller);
        controller.enqueue(encoder.encode(': connected\n\n'));
      },
      cancel() { browsers.delete(browser); },
    });
    return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' } });
  },
});

const reloadBrowsers = async () => {
  for (let attempt = 0; attempt < 100; attempt++) {
    const ready = await fetch(`http://127.0.0.1:${port}/`).then(response => response.ok, () => false);
    if (ready) {
      for (const browser of browsers) {
        try { browser.enqueue(encoder.encode('data: reload\n\n')); } catch { browsers.delete(browser); }
      }
      console.log(`Reloaded ${browsers.size} open page(s).`);
      return;
    }
    await Bun.sleep(100);
  }
  console.log('The server did not answer; open pages were not reloaded.');
};

const build = async (label: string, cmd: string[], cwd: string) => {
  const started = performance.now();
  const code = await Bun.spawn(cmd, { cwd, stdout: 'inherit', stderr: 'inherit' }).exited;
  console.log(code === 0
    ? `${label} built in ${Math.round(performance.now() - started)} ms.`
    : `${label} build failed (exit ${code}); the server keeps the last good build.`);
  return code === 0;
};

// The site's port is dev's own: it passes each request on to the server, so the old server answers until the new one
// does, however long that takes to start. Without a server yet, the page asks again by itself.
let target = 0;
Bun.serve({
  port,
  hostname: process.env.HOST || '127.0.0.1',
  idleTimeout: 120,
  async fetch(request) {
    const url = new URL(request.url);
    for (let attempt = 0; target && attempt < 2; attempt++) {
      try {
        return await fetch(`http://127.0.0.1:${target}${url.pathname}${url.search}`, { method: request.method, headers: request.headers, body: request.body, redirect: 'manual', decompress: false, signal: request.signal } as RequestInit);
      } catch (error) {
        // A server that stops between two: the next one has its place by now.
        if (request.signal.aborted || request.body) throw error;
        await Bun.sleep(100);
      }
    }
    return new Response('<!doctype html><meta http-equiv="refresh" content="1"><title>md3.io starts</title><p>The server starts.</p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  },
});
const freePort = () => { const probe = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response() }); const free = probe.port!; probe.stop(true); return free; };

const restart = async () => {
  const next = freePort();
  const starting = Bun.spawn(['bun', 'server.ts'], { cwd: root, env: { ...process.env, PORT: String(next), HOST: '127.0.0.1', MD3_LIVE_RELOAD_PORT: String(liveReloadPort) }, stdout: 'inherit', stderr: 'inherit' });
  incoming = starting;
  let stopped = false;
  void starting.exited.then(() => { stopped = true; });
  for (let waited = 0; !stopped && waited < 1200; waited++) {
    if (await fetch(`http://127.0.0.1:${next}/`).then(response => response.ok, () => false)) {
      const old = server;
      server = starting;
      incoming = null;
      target = next;
      old?.kill();
      return true;
    }
    await Bun.sleep(100);
  }
  starting.kill();
  incoming = null;
  console.log('The new server did not start; the last good one stays.');
  return false;
};

// Bun links file:../material file by file at install time, so a file material's build adds (a new
// component, a new chunk) is missing from node_modules/material until the next install.
const link = async () => {
  const dist = resolve(mtrlRoot, 'dist');
  const missing = readdirSync(dist, { recursive: true, withFileTypes: true })
    .some(entry => entry.isFile() && !existsSync(resolve(root, 'node_modules/material', entry.parentPath.slice(mtrlRoot.length + 1), entry.name)));
  return !missing || build('material link', ['bun', 'install'], root);
};

// The packages bun.lock names. Not over a local material: its link stands where the npm copy would go. A failed install
// stops the pass while a server runs; at the start, offline say, the site still comes up on the packages it has.
const install = async () => !!localMaterial || await build('packages', ['bun', 'install', '--frozen-lockfile'], root) || !server;

async function drain() {
  if (running) return;
  running = true;
  let passed = true;
  while (pending.size) {
    const step = order.find(s => pending.has(s))!;
    pending.delete(step);
    const ok = step === 'mtrl' ? await build('material', ['bun', 'run', 'build'], mtrlRoot)
      : step === 'link' ? await link()
      : step === 'install' ? await install()
      : step === 'site' ? await build('md3.io', ['bun', 'scripts/build.ts'], root)
      : await restart();
    // Nothing downstream of a failed build should pick up its result.
    if (!ok) {
      passed = false;
      pending.clear();
    }
  }
  if (passed) await reloadBrowsers();
  running = false;
  if (pending.size) void drain();
}

// Queue a step and every step after it; a burst of changes collapses into one pass.
let timer: ReturnType<typeof setTimeout> | undefined;
const schedule = (from: Step) => {
  for (const step of order.slice(order.indexOf(from))) pending.add(step);
  clearTimeout(timer);
  timer = setTimeout(drain, 200);
};

const on = (path: string, step: Step) => watch(path, { recursive: true }, () => schedule(step));
if (mtrlSources) on(resolve(mtrlRoot, 'src'), 'mtrl');
if (localMaterial) on(resolve(localMaterial, 'dist'), 'site');
// data/scenes is code the site runs; data/overview is what the pages and their playgrounds are made of; assets/playground,
// what the examples show.
for (const dir of ['src/client', 'src/shared', 'icons', 'styles', 'data/scenes', 'data/overview', 'assets/playground']) on(resolve(root, dir), 'site');
on(resolve(root, 'src/server'), 'server');
on(resolve(root, 'server.ts'), 'server');
on(resolve(root, 'docs'), 'server');
// By its times, not watch(): git and bun put a new bun.lock in the old one's place, and a watch stays on the old one.
watchFile(resolve(root, 'bun.lock'), { interval: 2000 }, (now, before) => { if (now.mtimeMs && now.mtimeMs !== before.mtimeMs) schedule('install'); });
console.log(`Watching ${localMaterial ? `${localMaterial}/dist` : mtrlSources ? `${mtrlRoot}/src` : 'npm\'s material (fixed)'}, src/client, src/shared, src/server, server.ts, styles, icons and docs. Live reload on port ${liveReloadPort}.`);

schedule('install');

for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => {
  incoming?.kill();
  server?.kill();
  process.exit(0);
});
