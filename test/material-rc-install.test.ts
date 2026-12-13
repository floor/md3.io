import { expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { computeIntegrity, extractPeerMeta, fetchAndStageTarball } from '../scripts/material-rc';

const scratch = () => mkdtempSync(join(tmpdir(), 'material-rc-test-'));
function archive(root: string, name: string, version: string, extra = {}) {
  const contents = join(root, name);
  mkdirSync(join(contents, 'package/dist'), { recursive: true });
  writeFileSync(join(contents, 'package/package.json'), JSON.stringify({ name, version, ...extra }));
  writeFileSync(join(contents, 'package/dist/index.js'), `export const version = ${JSON.stringify(version)};`);
  const path = join(root, `${name}.tgz`);
  const packed = Bun.spawnSync(['tar', '-czf', path, '-C', contents, 'package'], { env: { ...process.env, COPYFILE_DISABLE: '1' }, stderr: 'pipe' });
  if (packed.exitCode !== 0) throw new Error(packed.stderr.toString());
  return path;
}
async function command(args: string[], cwd: string) {
  const proc = Bun.spawn(args, { cwd, stdout: 'pipe', stderr: 'pipe', env: { ...process.env, BUN_INSTALL_CACHE_DIR: join(cwd, '.cache') } });
  const [code, stdout, stderr] = await Promise.all([proc.exited, new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
  return { code, output: stdout + stderr };
}

for (const published of [false, true]) test(`real gate installer preserves the full graph when material is ${published ? 'published' : 'unpublished'}`, async () => {
  const root = scratch(), version = '999.0.0-rc-fixture.0';
  const peer = { peerDependencies: { sentinel: '^2.0.0' }, peerDependenciesMeta: { sentinel: { optional: true } } };
  const candidate = archive(root, 'material', version, peer);
  archive(root, 'sentinel', '2.0.0');
  const bytes = readFileSync(candidate), integrity = computeIntegrity(bytes);
  let registryRequests = 0;
  const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch(req) {
    const path = new URL(req.url).pathname;
    registryRequests++;
    if (!published) return new Response('unpublished', { status: 404 });
    if (path.endsWith('.tgz')) return new Response(bytes);
    return Response.json({ name: 'material', 'dist-tags': { latest: version }, versions: {
      [version]: { name: 'material', version, ...peer, dist: { integrity, tarball: new URL('/material.tgz', req.url).href } },
    } });
  } });
  try {
    writeFileSync(join(root, '.npmrc'), `registry=${server.url}\n`);
    const manifest = { name: 'rc-fixture', dependencies: { material: 'file:./material.tgz', sentinel: 'file:./sentinel.tgz' } };
    writeFileSync(join(root, 'package.json'), JSON.stringify(manifest, null, 2));
    const prepared = await command(['bun', 'install', '--ignore-scripts'], root);
    expect(prepared.code, prepared.output).toBe(0);
    // Generate the real file-locator graph, then put only material into the final registry form.
    const generated = readFileSync(join(root, 'bun.lock'), 'utf8');
    const tuple = JSON.stringify([`material@${version}`, '', extractPeerMeta(peer), integrity]);
    const finalLock = generated.replace(/^(\s*"material":\s*)"[^"]+"(,?)$/m, `$1"${version}"$2`)
      .replace(/^(\s*"material":\s*)\[.*\](,?)$/m, `$1${tuple}$2`);
    manifest.dependencies.material = version;
    const finalPkg = JSON.stringify(manifest, null, 2);
    writeFileSync(join(root, 'package.json'), finalPkg);
    writeFileSync(join(root, 'bun.lock'), finalLock);
    const removed = await command(['trash', join(root, 'node_modules')], root);
    expect(removed.code, removed.output).toBe(0);
    registryRequests = 0;

    // Execute the checked-in command used by the real gate, not a reconstruction of its inline code.
    const installed = await command(['bun', resolve(import.meta.dir, '../scripts/install-material-rc.ts'), candidate, version, integrity], root);
    expect(installed.code, installed.output).toBe(0);
    expect(registryRequests).toBeGreaterThan(0);
    expect(installed.output.includes('installing validated candidate graph'), installed.output).toBe(!published);
    expect(JSON.parse(readFileSync(join(root, 'node_modules/material/package.json'), 'utf8')).version).toBe(version);
    expect(JSON.parse(readFileSync(join(root, 'node_modules/sentinel/package.json'), 'utf8')).version).toBe('2.0.0');
    expect(readFileSync(join(root, 'package.json'), 'utf8')).toBe(finalPkg);
    expect(readFileSync(join(root, 'bun.lock'), 'utf8')).toBe(finalLock);
    expect(readdirSync(root).some(name => name.startsWith('.material-rc-'))).toBe(false);
  } finally { server.stop(true); }
}, 120000);

test('failed promotion restores the previous usable package before cleanup', async () => {
  const root = scratch(), version = '999.0.0';
  const candidate = archive(root, 'material', version);
  const previous = join(root, 'unpacked', version, 'package');
  mkdirSync(previous, { recursive: true });
  writeFileSync(join(previous, 'last-good'), 'usable');
  let renames = 0;
  await expect(fetchAndStageTarball(candidate, join(root, 'unpacked'), { rename(from, to) {
    if (++renames === 2) throw new Error('forced promotion failure');
    renameSync(from, to);
  } })).rejects.toThrow('forced promotion failure');
  expect(readFileSync(join(previous, 'last-good'), 'utf8')).toBe('usable');
  expect(readdirSync(join(root, 'unpacked', version))).toEqual(['package']);
});

test('failed restoration retains the backup and identifies its recovery path', async () => {
  const root = scratch(), version = '999.0.0';
  const candidate = archive(root, 'material', version);
  const previous = join(root, 'unpacked', version, 'package');
  mkdirSync(previous, { recursive: true });
  writeFileSync(join(previous, 'last-good'), 'usable');
  let renames = 0;
  try {
    await fetchAndStageTarball(candidate, join(root, 'unpacked'), { rename(from, to) {
      if (++renames >= 2) throw new Error('forced rename failure');
      renameSync(from, to);
    } });
    throw new Error('expected restoration to fail');
  } catch (error) {
    const staging = readdirSync(join(root, 'unpacked', version)).find(name => name.startsWith('.staging-'))!;
    const backup = join(root, 'unpacked', version, staging, 'previous');
    expect(readFileSync(join(backup, 'last-good'), 'utf8')).toBe('usable');
    expect((error as Error).message).toContain(`last usable package retained at ${backup}`);
  }
});

test('candidate downloads refuse redirects, including HTTPS downgrades', async () => {
  for (const location of ['http://insecure.invalid/candidate.tgz', 'https://redirect.invalid/candidate.tgz']) {
    let calls = 0;
    const fetcher = (async (_input: unknown, init?: RequestInit) => {
      calls++;
      expect(init?.redirect).toBe('manual');
      return new Response(null, { status: 302, headers: { Location: location } });
    }) as typeof fetch;
    const root = scratch();
    await expect(fetchAndStageTarball('https://candidate.invalid/material.tgz', root, { fetch: fetcher })).rejects.toThrow('HTTP 302');
    expect(calls).toBe(1);
    expect(existsSync(join(root, '999.0.0'))).toBe(false);
  }
});
