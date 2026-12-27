import { createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'bun:test';
import {
  buildCommandArgv,
  createWebhookHandler,
  DEFAULT_WEBHOOK_ROUTES,
  DeployQueue,
  matchWebhookRoute,
  matchWebhookTagRoute,
  MAX_BODY_BYTES,
  verifyGithubSignature,
  ZERO_SHA,
  type DeployJob,
  type WebhookLogEntry,
  type WebhookRoute,
} from '../src/server/webhook-listener';

const SECRET = 'test-webhook-secret-never-logged-12345';
const SHA_1 = '1111111111111111111111111111111111111111';
const SHA_2 = '2222222222222222222222222222222222222222';
const SHA_3 = '3333333333333333333333333333333333333333';

const sign = (body: string | Uint8Array, secret = SECRET) =>
  `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;

const makePush = (repo: string, branch: string, after = SHA_1, extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    ref: `refs/heads/${branch}`,
    after,
    repository: { full_name: repo },
    ...extra,
  });

const makeRequest = (
  body: string | ReadableStream<Uint8Array>,
  headers: Record<string, string> = {},
  options: { method?: string; path?: string } = {},
) => {
  const path = options.path ?? '/hooks/github';
  const method = options.method ?? 'POST';
  const defaultHeaders: Record<string, string> = {
    'content-type': 'application/json',
    'x-github-event': 'push',
    'x-github-delivery': 'deliv-test-001',
  };
  if (typeof body === 'string' && !('x-hub-signature-256' in headers)) {
    defaultHeaders['x-hub-signature-256'] = sign(body);
  }
  return new Request(`http://127.0.0.1:4390${path}`, {
    method,
    headers: { ...defaultHeaders, ...headers },
    body: method === 'POST' ? body : undefined,
  });
};

describe('GitHub webhook signature verification', () => {
  test('accepts valid HMAC-SHA256 signatures (lowercase and uppercase hex)', () => {
    const raw = Buffer.from('{"hello":"world"}');
    const sig = sign(raw);
    expect(verifyGithubSignature(SECRET, raw, sig)).toBe(true);
    expect(verifyGithubSignature(SECRET, raw, `sha256=${sig.slice(7).toUpperCase()}`)).toBe(true);
  });

  test('rejects wrong secret, missing header, malformed prefix/length, and tampered body', () => {
    const raw = Buffer.from('{"hello":"world"}');
    const valid = sign(raw);
    expect(verifyGithubSignature('wrong-secret', raw, valid)).toBe(false);
    expect(verifyGithubSignature(SECRET, raw, null)).toBe(false);
    expect(verifyGithubSignature(SECRET, raw, '')).toBe(false);
    expect(verifyGithubSignature(SECRET, raw, valid.slice(7))).toBe(false); // missing sha256=
    expect(verifyGithubSignature(SECRET, raw, `${valid}aa`)).toBe(false); // wrong length
    expect(verifyGithubSignature(SECRET, raw, 'sha256=' + 'z'.repeat(64))).toBe(false); // non-hex
    expect(verifyGithubSignature(SECRET, Buffer.from('{"hello":"tampered"}'), valid)).toBe(false);
    expect(verifyGithubSignature('', raw, valid)).toBe(false);
  });
});

describe('GitHub webhook routing table', () => {
  test('maps md3.io main, md3.io next, material next and material-addons next to the right sites', () => {
    const prod = matchWebhookRoute(DEFAULT_WEBHOOK_ROUTES, 'floor/md3.io', 'main');
    expect(prod?.site).toBe('md3.io');
    expect(prod?.passSha).toBe(true);
    expect(prod?.command.at(-1)).toContain('deploy-stable-guard.sh');

    const previewSite = matchWebhookRoute(DEFAULT_WEBHOOK_ROUTES, 'floor/md3.io', 'next');
    expect(previewSite?.site).toBe('next.md3.io');
    expect(previewSite?.passSha).toBeFalsy();
    expect(previewSite?.command.at(-1)).toContain('preview-next.sh');

    const previewMaterial = matchWebhookRoute(DEFAULT_WEBHOOK_ROUTES, 'floor/material', 'next');
    expect(previewMaterial?.site).toBe('next.md3.io');
    expect(previewMaterial?.command.at(-1)).toContain('preview-next.sh');

    const previewAddons = matchWebhookRoute(DEFAULT_WEBHOOK_ROUTES, 'floor/material-addons', 'next');
    expect(previewAddons?.site).toBe('next.md3.io');
    expect(previewAddons?.command.at(-1)).toContain('preview-next.sh');
    expect(matchWebhookRoute(DEFAULT_WEBHOOK_ROUTES, 'floor/material-addons', 'main')).toBeNull();

    // Case-insensitive repo, exact branch
    expect(matchWebhookRoute(DEFAULT_WEBHOOK_ROUTES, 'Floor/MD3.io', 'main')?.site).toBe('md3.io');
    expect(matchWebhookRoute(DEFAULT_WEBHOOK_ROUTES, 'floor/md3.io', 'Main')).toBeNull();
    expect(matchWebhookRoute(DEFAULT_WEBHOOK_ROUTES, 'floor/material', 'main')).toBeNull();
    expect(matchWebhookRoute(DEFAULT_WEBHOOK_ROUTES, 'other/repo', 'main')).toBeNull();
  });

  test('supports adding another site via the table without changing listener code', () => {
    const routes: WebhookRoute[] = [
      ...DEFAULT_WEBHOOK_ROUTES,
      { repo: 'floor/vlist.io', branch: 'main', site: 'vlist.io', command: ['/bin/bash', '/home/floor/vlist.io/scripts/deploy.sh'], passSha: true },
    ];
    const matched = matchWebhookRoute(routes, 'floor/vlist.io', 'main');
    expect(matched?.site).toBe('vlist.io');
    expect(buildCommandArgv(matched!, SHA_1)).toEqual(['/bin/bash', '/home/floor/vlist.io/scripts/deploy.sh', SHA_1]);
    expect(() => buildCommandArgv(matched!, 'not-a-sha; rm -rf /')).toThrow();
  });
});

describe('GitHub webhook per-site DeployQueue', () => {
  test('two pushes during an active run coalesce into one follow-up with the latest SHA', async () => {
    const runs: { site: string; argv: readonly string[]; sha: string }[] = [];
    const logs: WebhookLogEntry[] = [];
    let releaseFirst!: () => void;
    const firstBlocked = new Promise<void>(resolve => { releaseFirst = resolve; });

    const queue = new DeployQueue(async (argv, job) => {
      runs.push({ site: job.route.site, argv, sha: job.sha });
      if (runs.length === 1) await firstBlocked;
      return { ok: true, exitCode: 0 };
    }, entry => logs.push(entry));

    const route = matchWebhookRoute(DEFAULT_WEBHOOK_ROUTES, 'floor/md3.io', 'main')!;
    expect(queue.enqueue({ delivery: 'd1', route, sha: SHA_1 })).toBe('started');
    expect(queue.enqueue({ delivery: 'd2', route, sha: SHA_2 })).toBe('coalesced');
    expect(queue.enqueue({ delivery: 'd3', route, sha: SHA_3 })).toBe('coalesced');

    // Only the first run has started while it is still active.
    expect(runs).toHaveLength(1);
    expect(runs[0]!.sha).toBe(SHA_1);

    releaseFirst();
    await queue.drain();

    // Exactly one follow-up ran, with the latest SHA (SHA_3); SHA_2 was superseded.
    expect(runs).toHaveLength(2);
    expect(runs[1]!.sha).toBe(SHA_3);
    expect(runs[1]!.argv.at(-1)).toBe(SHA_3);
    expect(logs.map(l => `${l.sha}:${l.outcome}`)).toEqual([`${SHA_1}:deploy-ok`, `${SHA_3}:deploy-ok`]);
  });

  test('runs different sites independently and continues draining after a failed run', async () => {
    const started: string[] = [];
    const logs: WebhookLogEntry[] = [];
    let releaseProd!: () => void;
    const prodBlocked = new Promise<void>(resolve => { releaseProd = resolve; });

    const queue = new DeployQueue(async (_argv, job) => {
      started.push(`${job.route.site}:${job.sha}`);
      if (job.route.site === 'md3.io' && job.sha === SHA_1) {
        await prodBlocked;
        return { ok: false, exitCode: 1 };
      }
      return { ok: true, exitCode: 0 };
    }, entry => logs.push(entry));

    const prod = matchWebhookRoute(DEFAULT_WEBHOOK_ROUTES, 'floor/md3.io', 'main')!;
    const next = matchWebhookRoute(DEFAULT_WEBHOOK_ROUTES, 'floor/md3.io', 'next')!;
    queue.enqueue({ delivery: 'p1', route: prod, sha: SHA_1 });
    queue.enqueue({ delivery: 'n1', route: next, sha: SHA_2 });
    queue.enqueue({ delivery: 'p2', route: prod, sha: SHA_3 });

    // Both sites started immediately without blocking each other.
    expect(started).toContain(`md3.io:${SHA_1}`);
    expect(started).toContain(`next.md3.io:${SHA_2}`);

    releaseProd();
    await queue.drain();

    expect(started).toContain(`md3.io:${SHA_3}`);
    expect(logs.some(l => l.sha === SHA_1 && l.outcome === 'deploy-failed(exit=1)')).toBe(true);
    expect(logs.some(l => l.sha === SHA_3 && l.outcome === 'deploy-ok')).toBe(true);
  });
});

describe('GitHub webhook HTTP handler', () => {
  const setup = () => {
    const runs: { argv: readonly string[]; job: DeployJob }[] = [];
    const logs: WebhookLogEntry[] = [];
    const queue = new DeployQueue(async (argv, job) => {
      runs.push({ argv, job });
      return { ok: true, exitCode: 0 };
    }, entry => logs.push(entry));
    const handler = createWebhookHandler({ secret: SECRET, queue, log: entry => logs.push(entry) });
    return { handler, queue, runs, logs };
  };

  test('enforces path, method, content-type, signature, and event rules', async () => {
    const { handler, runs, logs } = setup();

    expect((await handler(makeRequest('{}', {}, { path: '/other' }))).status).toBe(404);
    expect((await handler(makeRequest('', {}, { method: 'GET' }))).status).toBe(405);
    expect((await handler(makeRequest('{}', { 'content-type': 'text/plain' }))).status).toBe(415);
    expect((await handler(makeRequest('{}', { 'x-hub-signature-256': '' }))).status).toBe(401);
    expect((await handler(makeRequest('{}', { 'x-hub-signature-256': sign('{}', 'wrong') }))).status).toBe(401);

    const pingBody = JSON.stringify({ zen: 'Keep it logically awesome.', repository: { full_name: 'floor/md3.io' } });
    const pingRes = await handler(makeRequest(pingBody, { 'x-github-event': 'ping' }));
    expect(pingRes.status).toBe(200);

    const issueRes = await handler(makeRequest(JSON.stringify({ action: 'opened' }), { 'x-github-event': 'issues' }));
    expect(issueRes.status).toBe(204);

    const unknownRepo = await handler(makeRequest(makePush('floor/unknown', 'main', SHA_1)));
    expect(unknownRepo.status).toBe(204);

    const deletedBranch = await handler(makeRequest(makePush('floor/md3.io', 'main', ZERO_SHA, { deleted: true })));
    expect(deletedBranch.status).toBe(204);

    const badSha = await handler(makeRequest(makePush('floor/md3.io', 'main', 'abc; echo pwned')));
    expect(badSha.status).toBe(400);

    expect(runs).toHaveLength(0);
    // Secret and body never appear in any log entry
    const logBlob = JSON.stringify(logs);
    expect(logBlob).not.toContain(SECRET);
    expect(logBlob).not.toContain('Keep it logically awesome');
  });

  test('enforces the 1 MiB body limit via both Content-Length and streaming', async () => {
    const { handler } = setup();

    const oversized = 'a'.repeat(MAX_BODY_BYTES + 1);
    const declaredRes = await handler(makeRequest(oversized, {
      'content-length': String(oversized.length),
      'x-hub-signature-256': sign('ignored'),
    }));
    expect(declaredRes.status).toBe(413);

    // Stream without Content-Length header
    const chunk = new Uint8Array(64 * 1024);
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent > MAX_BODY_BYTES + chunk.byteLength) {
          controller.close();
          return;
        }
        sent += chunk.byteLength;
        controller.enqueue(chunk);
      },
    });
    const streamRes = await handler(makeRequest(stream, { 'x-hub-signature-256': sign('ignored') }));
    expect(streamRes.status).toBe(413);
  });

  test('dispatches valid signed pushes to the right site and logs delivery metadata', async () => {
    const { handler, queue, runs, logs } = setup();

    const res = await handler(makeRequest(makePush('floor/md3.io', 'main', SHA_1), {
      'x-github-delivery': 'delivery-prod-42',
    }));
    expect(res.status).toBe(202);
    await queue.drain();

    expect(runs).toHaveLength(1);
    expect(runs[0]!.argv).toEqual(['/bin/bash', '/home/floor/md3io-webhook/current/scripts/deploy-stable-guard.sh', SHA_1]);
    expect(logs.some(l => l.delivery === 'delivery-prod-42' && l.repo === 'floor/md3.io' && l.branch === 'main' && l.sha === SHA_1 && l.outcome === '202 started')).toBe(true);
    expect(JSON.stringify(logs)).not.toContain(SECRET);
  });

  test('pokes the material release webhook on floor/material refs/tags/v* with a static argv and no payload data', async () => {
    const { handler, queue, runs, logs } = setup();

    const makeTagPush = (repo: string, tag: string, after = SHA_1, extra: Record<string, unknown> = {}) =>
      JSON.stringify({ ref: `refs/tags/${tag}`, after, repository: { full_name: repo }, ...extra });

    // Matching tag push on floor/material
    const res = await handler(makeRequest(makeTagPush('floor/material', 'v3.20.2', SHA_2), {
      'x-github-delivery': 'delivery-tag-3202',
    }));
    expect(res.status).toBe(202);
    await queue.drain();

    expect(runs).toHaveLength(1);
    expect(runs[0]!.argv).toEqual([
      '/usr/bin/curl', '-fsS', '--max-time', '15', '-X', 'POST',
      'https://hooks.floor.io/webhook/md3io-material-release',
    ]);
    // Never includes tag name, commit SHA, or any payload string in argv
    expect(runs[0]!.argv.join(' ')).not.toContain('v3.20.2');
    expect(runs[0]!.argv.join(' ')).not.toContain(SHA_2);
    expect(matchWebhookTagRoute(DEFAULT_WEBHOOK_ROUTES, 'floor/material', 'v3.20.2')?.site).toBe('md3io-material-release');
    expect(logs.some(l => l.delivery === 'delivery-tag-3202' && l.site === 'md3io-material-release' && l.outcome === '202 started')).toBe(true);

    // Non-v* tag, bare 'v', deleted tag, and tags on other repos are ignored
    expect((await handler(makeRequest(makeTagPush('floor/material', 'nightly-20261218', SHA_1)))).status).toBe(204);
    expect((await handler(makeRequest(makeTagPush('floor/material', 'v', SHA_1)))).status).toBe(204);
    expect((await handler(makeRequest(makeTagPush('floor/material', 'v3.20.2', ZERO_SHA, { deleted: true })))).status).toBe(204);
    expect((await handler(makeRequest(makeTagPush('floor/md3.io', 'v3.20.2', SHA_1)))).status).toBe(204);
    expect((await handler(makeRequest(makeTagPush('floor/material', 'v3.20.2', 'not-a-sha')))).status).toBe(400);
    await queue.drain();
    expect(runs).toHaveLength(1);
  });
});

describe('Cross-process deploy locks and pm2 release-safe paths', () => {
  const repoRoot = resolve(import.meta.dir, '..');

  test('ecosystem.webhook.config.cjs keeps the live cwd and starts automatic entry points outside releases', () => {
    const raw = readFileSync(join(repoRoot, 'ecosystem.webhook.config.cjs'), 'utf8');
    expect(raw).not.toMatch(/cwd:\s*__dirname/);
    const config = require(join(repoRoot, 'ecosystem.webhook.config.cjs')) as {
      apps: { name: string; cwd: string; args: string | string[] }[];
    };
    const webhook = config.apps.find(a => a.name === 'md3.io-webhook');
    const hourly = config.apps.find(a => a.name === 'md3.io-hourly-check');
    expect(webhook?.cwd).toBe('/home/floor/md3.io');
    expect(webhook?.args).toBe('/home/floor/md3io-webhook/current/scripts/webhook-listener.ts');
    expect(hourly?.args).toContain('while :; do /bin/bash /home/floor/md3io-webhook/current/scripts/webhook-hourly-check.sh; sleep 3600; done');
    expect(hourly?.cwd).toBe('/home/floor/md3.io');
  });

  test('deploy-stable.sh and preview-next.sh enforce per-site flock locks and refuse symlinks', async () => {
    const stableScript = readFileSync(join(repoRoot, 'scripts/deploy-release.sh'), 'utf8');
    const previewScript = readFileSync(join(repoRoot, 'scripts/preview-next.sh'), 'utf8');
    expect(stableScript).toContain('.md3io-stable-deploy.lock');
    expect(stableScript).toContain('flock -x 8');
    expect(previewScript).toContain('.md3io-next-preview.lock');
    expect(previewScript).toContain('PREVIEW_LOCK_WAIT');

    // On Linux (where flock(1) is installed), prove a second caller of deploy-stable.sh blocks until the first releases the lock.
    if (process.platform === 'linux') {
      const dir = mkdtempSync(join(tmpdir(), 'md3io-lock-test-'));
      try {
        const lockFile = join(dir, '.md3io-stable-guard.lock');
        // 1. Symlink lock file is refused immediately.
        const target = join(dir, 'target');
        writeFileSync(target, '');
        symlinkSync(target, lockFile);
        const sym = Bun.spawnSync(['/bin/bash', join(repoRoot, 'scripts/deploy-stable-guard.sh'), SHA_1], {
          env: { ...process.env, DEPLOY_DIR: dir },
        });
        expect(sym.exitCode).not.toBe(0);
        expect(sym.stderr.toString()).toContain('symlink');
        rmSync(lockFile);

        // 2. Second caller waits while first caller holds the per-site flock.
        const holder = Bun.spawn(
          ['/bin/bash', '-c', `exec 8<>"$1"; flock -x 8; echo locked; sleep 0.5; echo releasing`, '_', lockFile],
          { stdout: 'pipe', stderr: 'pipe' },
        );
        const reader = holder.stdout.getReader();
        const firstChunk = await reader.read();
        reader.releaseLock();
        expect(new TextDecoder().decode(firstChunk.value)).toContain('locked');

        const t0 = performance.now();
        // Second caller tries to deploy an invalid SHA after acquiring the lock (proves it waited before running).
        const waiter = Bun.spawn(['/bin/bash', join(repoRoot, 'scripts/deploy-stable-guard.sh'), 'not-a-sha'], {
          env: { ...process.env, DEPLOY_DIR: dir },
          stdout: 'pipe',
          stderr: 'pipe',
        });
        const waiterExit = await waiter.exited;
        const elapsedMs = performance.now() - t0;
        await holder.exited;
        expect(waiterExit).not.toBe(0);
        expect(elapsedMs).toBeGreaterThanOrEqual(350);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });
});
