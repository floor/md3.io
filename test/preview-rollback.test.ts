import { test, expect } from 'bun:test';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, renameSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const helper = resolve('scripts/preview-rollback.sh');
async function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'preview-recovery-'));
  const live = join(root, 'md3.io-next'), backup = join(root, 'snapshot');
  mkdirSync(live); mkdirSync(backup);
  const git = (...args: string[]) => {
    const result = Bun.spawnSync(['git', ...args], { cwd: live, stdout: 'pipe', stderr: 'pipe' });
    if (result.exitCode) throw new Error(result.stderr.toString());
    return result.stdout.toString().trim();
  };
  const oldMarker = '<meta name="md3-preview" content="material 3.17.2; next abc1234">';
  git('init', '--quiet');
  writeFileSync(join(live, 'package.json'), '{"dependencies":{"material":"3.17.2"}}\n');
  writeFileSync(join(live, 'bun.lock'), 'old exact integrity\n');
  writeFileSync(join(live, '.gitignore'), 'node_modules/\ndist/\n.preview-version\n');
  git('add', '.'); git('-c', 'user.name=Preview test', '-c', 'user.email=preview@example.invalid', 'commit', '--quiet', '-m', 'last good');
  const oldCommit = git('rev-parse', 'HEAD');
  mkdirSync(join(live, 'node_modules/material'), { recursive: true }); mkdirSync(join(live, 'dist'));
  writeFileSync(join(live, 'node_modules/material/package.json'), '{"version":"3.17.2"}');
  writeFileSync(join(live, 'dist/index.html'), oldMarker + '<p>last good build</p>');
  writeFileSync(join(live, '.preview-version'), `3.17.2\n${oldCommit}\n`);
  const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => {
    try {
      const version = JSON.parse(readFileSync(join(live, 'node_modules/material/package.json'), 'utf8')).version;
      if (version !== '3.17.2') return new Response('bad candidate', { status: 503 });
      return new Response(readFileSync(join(live, 'dist/index.html'), 'utf8'));
    } catch { return new Response('unavailable', { status: 503 }); }
  } });
  return { root, live, backup, git, oldMarker, oldCommit, server };
}

test('failed preview health restores the last-good commit, material, build and record; logs the failed inputs', async () => {
  const f = await fixture();
  try {
    for (const name of ['package.json', 'bun.lock', '.preview-version']) writeFileSync(join(f.backup, name), readFileSync(join(f.live, name)));
    for (const name of ['node_modules', 'dist']) renameSync(join(f.live, name), join(f.backup, name));
    writeFileSync(join(f.live, 'package.json'), '{"dependencies":{"material":"3.18.0-next.99"}}');
    f.git('add', 'package.json'); f.git('-c', 'user.name=Preview test', '-c', 'user.email=preview@example.invalid', 'commit', '--quiet', '-m', 'bad candidate');
    const badCommit = f.git('rev-parse', 'HEAD');
    mkdirSync(join(f.live, 'node_modules/material'), { recursive: true }); mkdirSync(join(f.live, 'dist'));
    writeFileSync(join(f.live, 'node_modules/material/package.json'), '{"version":"3.18.0-next.99"}');
    writeFileSync(join(f.live, 'dist/index.html'), '<p>broken candidate</p>');
    writeFileSync(join(f.live, 'bun.lock'), 'bad integrity');
    writeFileSync(join(f.live, '.preview-version'), 'incorrect candidate record');
    expect((await fetch(f.server.url)).status).toBe(503);
    const child = Bun.spawn(['bash', '-c', 'set -euo pipefail\nsource "$1"\npreview_health_url="$7"\nreload_file="$8"\npreview_reload_restored() { printf reload > "$reload_file"; }\npreview_recover_failure 1 live-health "$6" 3.18.0-next.99 "$2" "$3" "$4" "$5" 1 || exit 99\nexit 1', 'fixture', helper, f.live, f.backup, f.oldCommit, f.oldMarker, badCommit, f.server.url.href, join(f.root, 'reload')], { stdout: 'pipe', stderr: 'pipe' });
    const [code, error] = await Promise.all([child.exited, new Response(child.stderr).text()]);
    expect(code).toBe(1); // The failed update remains failed after a successful recovery.
    expect(f.git('rev-parse', 'HEAD')).toBe(f.oldCommit);
    expect(readFileSync(join(f.live, 'package.json'), 'utf8')).toContain('3.17.2');
    expect(readFileSync(join(f.live, 'bun.lock'), 'utf8')).toBe('old exact integrity\n');
    expect(readFileSync(join(f.live, '.preview-version'), 'utf8')).toBe(`3.17.2\n${f.oldCommit}\n`);
    expect(existsSync(join(f.root, 'reload'))).toBe(true);
    const response = await fetch(f.server.url); expect(response.status).toBe(200); expect(await response.text()).toContain('last good build');
    for (const text of ['stage=live-health', `next_sha=${badCommit}`, 'material=3.18.0-next.99', 'exit=1', 'restored last-good', 'HTTP 200 verified']) expect(error).toContain(text);
  } finally { f.server.stop(true); }
});

test('unpromoted candidate failure leaves the last-good service running and logs its revision and version', async () => {
  const f = await fixture();
  try {
    const attempted = 'b'.repeat(40);
    const child = Bun.spawn(['bash', '-c', 'set -euo pipefail\nsource "$1"\npreview_health_url="$6"\npreview_reload_restored() { exit 99; }\npreview_recover_failure 1 candidate-build "$5" 3.18.0-next.99 "$2" unused "$3" "$4" 0', 'fixture', helper, f.live, f.oldCommit, f.oldMarker, attempted, f.server.url.href], { stdout: 'pipe', stderr: 'pipe' });
    const [code, error] = await Promise.all([child.exited, new Response(child.stderr).text()]);
    expect(code).toBe(0);
    expect(f.git('rev-parse', 'HEAD')).toBe(f.oldCommit);
    const response = await fetch(f.server.url); expect(response.status).toBe(200); expect(await response.text()).toContain('last good build');
    for (const text of ['stage=candidate-build', `next_sha=${attempted}`, 'material=3.18.0-next.99', 'candidate was never promoted', 'still answers 200']) expect(error).toContain(text);
  } finally { f.server.stop(true); }
});

test('undo continues when the running preview has no identity marker', async () => {
  const source = readFileSync('ops/next-preview-root-undo.sh', 'utf8');
  const block = source.slice(source.indexOf('preview_page='), source.indexOf('rm -- "$link"'));
  expect(block).not.toContain('stop ');
  const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response('unexpected service, no marker') });
  try {
    const child = Bun.spawn(['bash', '-c', 'set -euo pipefail\n' + block.replace('http://127.0.0.1:4301/', server.url.href) + '\necho undo-continues'], { stdout: 'pipe', stderr: 'pipe' });
    const [code, out, error] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()]);
    expect(code).toBe(0); expect(out).toContain('undo-continues'); expect(error).toContain('disabling its public route anyway');
  } finally { server.stop(true); }
});

test('an unhealthy live service does not block probing a repair candidate', async () => {
  const source = readFileSync('scripts/preview-next.sh', 'utf8');
  const start = source.indexOf('if ! grep -Fq \'name="md3-preview"\'');
  const block = source.slice(start, source.indexOf('changed=$(git diff', start));
  const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response('crashed preview', { status: 503 }) });
  try {
    const child = Bun.spawn(['bash', '-c', 'set -euo pipefail\nsource "$1"\nprevious_marker=expected\nnext_sha=bbbbbbbb\nversion=3.18.0-next.1\n' + block.replace('http://127.0.0.1:4301/', server.url.href) + '\necho candidate-probe-next', 'fixture', helper], { stdout: 'pipe', stderr: 'pipe' });
    const [code, out, error] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()]);
    expect(code).toBe(0); expect(out).toContain('candidate-probe-next');
    expect(error).toContain('down or unhealthy'); expect(error).toContain('next_sha=bbbbbbbb material=3.18.0-next.1');
    expect(source.indexOf('phase=candidate-health')).toBeLessThan(source.indexOf('promoted=1'));
    expect(source).not.toContain('require_running_app');
  } finally { server.stop(true); }
});
