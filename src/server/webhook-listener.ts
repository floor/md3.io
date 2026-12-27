// Signed GitHub webhook listener core for automated deploys (md3.io, next.md3.io, and future floor sites).
// Security model:
//   - Listens on loopback only (proxied by nginx at /hooks/github).
//   - Verifies X-Hub-Signature-256 (HMAC-SHA256 of raw body bytes, constant-time compare) before JSON parsing.
//   - Enforces application/json and a hard 1 MiB body limit (checked on Content-Length and while streaming).
//   - Never builds a shell command from payload data: routes map (repo, branch) to a static argv array, and
//     only a validated 40-hex commit SHA may be passed as an argument.
//   - Serializes runs per site; multiple pushes during a run coalesce into one follow-up with the latest SHA.
import { createHmac, timingSafeEqual } from 'node:crypto';

export const MAX_BODY_BYTES = 1024 * 1024; // 1 MiB
export const FULL_SHA_RE = /^[0-9a-f]{40}$/;
export const ZERO_SHA = '0'.repeat(40);
const SIGNATURE_RE = /^sha256=([0-9a-fA-F]{64})$/;

export interface WebhookRoute {
  /** GitHub repository full_name, e.g. 'floor/md3.io'. */
  repo: string;
  /** Branch name without 'refs/heads/', e.g. 'main' or 'next'. */
  branch?: string;
  /** Tag prefix without 'refs/tags/', e.g. 'v' to match 'refs/tags/v*'. */
  tagPrefix?: string;
  /** Target site key for per-site serialization, e.g. 'md3.io' or 'next.md3.io'. */
  site: string;
  /** Static argv prefix executed directly without a shell. */
  command: readonly string[];
  /** When true, appends the validated 40-hex commit SHA as the final argument. */
  passSha?: boolean;
}

export const DEFAULT_WEBHOOK_ROUTES: readonly WebhookRoute[] = [
  {
    repo: 'floor/md3.io',
    branch: 'main',
    site: 'md3.io',
    command: ['/bin/bash', '/home/floor/md3io-webhook/current/scripts/deploy-stable-guard.sh'],
    passSha: true,
  },
  {
    repo: 'floor/md3.io',
    branch: 'next',
    site: 'next.md3.io',
    command: ['/usr/bin/env', 'PREVIEW_LOCK_WAIT=1', '/bin/bash', '/home/floor/md3.io-next/scripts/preview-next.sh'],
  },
  {
    repo: 'floor/material',
    branch: 'next',
    site: 'next.md3.io',
    command: ['/usr/bin/env', 'PREVIEW_LOCK_WAIT=1', '/bin/bash', '/home/floor/md3.io-next/scripts/preview-next.sh'],
  },
  {
    repo: 'floor/material',
    tagPrefix: 'v',
    site: 'md3io-material-release',
    command: ['/usr/bin/curl', '-fsS', '--max-time', '15', '-X', 'POST', 'https://hooks.floor.io/webhook/md3io-material-release'],
  },
  {
    repo: 'floor/material-addons',
    branch: 'next',
    site: 'next.md3.io',
    command: ['/usr/bin/env', 'PREVIEW_LOCK_WAIT=1', '/bin/bash', '/home/floor/md3.io-next/scripts/preview-next.sh'],
  },
];

/** Constant-time verification of GitHub's X-Hub-Signature-256 header against raw request bytes. */
export function verifyGithubSignature(secret: string, rawBody: Uint8Array, signatureHeader: string | null): boolean {
  if (!secret || !signatureHeader) return false;
  const match = SIGNATURE_RE.exec(signatureHeader.trim());
  if (!match) return false;
  const actual = Buffer.from(match[1]!, 'hex');
  const expected = createHmac('sha256', secret).update(rawBody).digest();
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

/** Look up a static route for a pushed (repo, branch). Repo comparison is case-insensitive; branch is exact. */
export function matchWebhookRoute(routes: readonly WebhookRoute[], repo: string, branch: string): WebhookRoute | null {
  const repoLower = repo.toLowerCase();
  return routes.find(r => r.repo.toLowerCase() === repoLower && r.branch !== undefined && r.branch === branch) ?? null;
}

/** Look up a static route for a pushed tag (repo, tag name without 'refs/tags/'). */
export function matchWebhookTagRoute(routes: readonly WebhookRoute[], repo: string, tag: string): WebhookRoute | null {
  const repoLower = repo.toLowerCase();
  return routes.find(
    r => r.repo.toLowerCase() === repoLower && r.tagPrefix !== undefined && tag.startsWith(r.tagPrefix) && tag.length > r.tagPrefix.length,
  ) ?? null;
}

export interface DeployJob {
  delivery: string;
  route: WebhookRoute;
  sha: string;
}

export interface DeployResult {
  ok: boolean;
  exitCode: number;
  error?: string;
}

export type DeployRunner = (argv: readonly string[], job: DeployJob) => Promise<DeployResult>;

export interface WebhookLogEntry {
  delivery: string;
  event: string;
  repo: string;
  branch: string;
  sha: string;
  site: string;
  outcome: string;
}

export type WebhookLogger = (entry: WebhookLogEntry) => void;

const sanitizeLogField = (value: string | null | undefined, max = 128): string =>
  (value ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max) || '-';

/** Build the final argv for a matched route, re-validating the commit SHA before execution. */
export function buildCommandArgv(route: WebhookRoute, sha: string): readonly string[] {
  if (!FULL_SHA_RE.test(sha)) throw new Error(`Invalid commit SHA: ${sha}`);
  return route.passSha ? [...route.command, sha] : [...route.command];
}

/** Per-site serial deploy queue: at most one run per site; pushes during a run coalesce to one follow-up with the latest SHA. */
export class DeployQueue {
  private readonly active = new Set<string>();
  private readonly pending = new Map<string, DeployJob>();
  private readonly inflight = new Set<Promise<void>>();

  constructor(
    private readonly runner: DeployRunner,
    private readonly log: WebhookLogger,
  ) {}

  enqueue(job: DeployJob): 'started' | 'coalesced' {
    const { site } = job.route;
    if (this.active.has(site)) {
      this.pending.set(site, job);
      return 'coalesced';
    }
    this.start(job);
    return 'started';
  }

  private start(job: DeployJob): void {
    const { site } = job.route;
    this.active.add(site);
    const task = this.runJob(job).finally(() => {
      const next = this.pending.get(site);
      if (next) {
        this.pending.delete(site);
        this.start(next);
      } else {
        this.active.delete(site);
      }
    });
    this.inflight.add(task);
    void task.finally(() => this.inflight.delete(task));
  }

  private async runJob(job: DeployJob): Promise<void> {
    let result: DeployResult;
    try {
      const argv = buildCommandArgv(job.route, job.sha);
      result = await this.runner(argv, job);
    } catch (error) {
      result = { ok: false, exitCode: 1, error: (error as Error).message };
    }
    this.log({
      delivery: job.delivery,
      event: 'push',
      repo: job.route.repo,
      branch: job.route.branch ?? (job.route.tagPrefix ? `tags/${job.route.tagPrefix}*` : '-'),
      sha: job.sha,
      site: job.route.site,
      outcome: result.ok ? 'deploy-ok' : `deploy-failed(exit=${result.exitCode})`,
    });
  }

  /** Wait until all active and coalesced jobs finish (used in tests and graceful shutdown). */
  async drain(): Promise<void> {
    while (this.inflight.size > 0) {
      await Promise.all([...this.inflight]);
    }
  }
}

const isJsonContentType = (header: string | null): boolean => {
  if (!header) return false;
  const mediaType = header.split(';', 1)[0]?.trim().toLowerCase();
  return mediaType === 'application/json';
};

/** Read request body up to maxBytes, aborting early with null if the stream exceeds the limit. */
async function readBoundedBody(request: Request, maxBytes: number): Promise<Uint8Array | null> {
  const lengthHeader = request.headers.get('content-length');
  if (lengthHeader !== null) {
    const declared = Number(lengthHeader);
    if (!Number.isFinite(declared) || declared < 0 || declared > maxBytes) return null;
  }
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

export interface WebhookHandlerOptions {
  secret: string;
  routes?: readonly WebhookRoute[];
  queue: DeployQueue;
  log?: WebhookLogger;
  path?: string;
  maxBodyBytes?: number;
}

export const defaultLogger: WebhookLogger = (entry) => {
  console.log(
    `[webhook] delivery=${entry.delivery} event=${entry.event} repo=${entry.repo} branch=${entry.branch} sha=${entry.sha} site=${entry.site} outcome=${entry.outcome}`,
  );
};

/** Create a Fetch-compatible handler for signed GitHub webhooks. */
export function createWebhookHandler(options: WebhookHandlerOptions): (request: Request) => Promise<Response> {
  const routes = options.routes ?? DEFAULT_WEBHOOK_ROUTES;
  const log = options.log ?? defaultLogger;
  const expectedPath = options.path ?? '/hooks/github';
  const maxBodyBytes = options.maxBodyBytes ?? MAX_BODY_BYTES;

  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    const delivery = sanitizeLogField(request.headers.get('x-github-delivery'));
    const event = sanitizeLogField(request.headers.get('x-github-event'), 64);

    const record = (outcome: string, fields: Partial<WebhookLogEntry> = {}) => {
      log({
        delivery,
        event,
        repo: sanitizeLogField(fields.repo),
        branch: sanitizeLogField(fields.branch),
        sha: sanitizeLogField(fields.sha),
        site: sanitizeLogField(fields.site),
        outcome,
      });
    };

    if (url.pathname !== expectedPath) {
      return new Response('Not Found', { status: 404 });
    }
    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
    }
    if (!isJsonContentType(request.headers.get('content-type'))) {
      record('415 unsupported-media-type');
      return new Response('Unsupported Media Type', { status: 415 });
    }

    const rawBody = await readBoundedBody(request, maxBodyBytes);
    if (rawBody === null) {
      record('413 payload-too-large');
      return new Response('Payload Too Large', { status: 413 });
    }

    if (!verifyGithubSignature(options.secret, rawBody, request.headers.get('x-hub-signature-256'))) {
      record('401 invalid-signature');
      return new Response('Unauthorized', { status: 401 });
    }

    let payload: Record<string, unknown>;
    try {
      const parsed = JSON.parse(new TextDecoder().decode(rawBody));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        record('400 invalid-json');
        return new Response('Bad Request', { status: 400 });
      }
      payload = parsed as Record<string, unknown>;
    } catch {
      record('400 invalid-json');
      return new Response('Bad Request', { status: 400 });
    }

    if (event === 'ping') {
      const repo = typeof (payload.repository as { full_name?: unknown } | undefined)?.full_name === 'string'
        ? (payload.repository as { full_name: string }).full_name
        : '-';
      record('200 ping', { repo });
      return Response.json({ ok: true, event: 'ping' }, { status: 200 });
    }

    if (event !== 'push') {
      record('204 ignored-event');
      return new Response(null, { status: 204 });
    }

    const repo = typeof (payload.repository as { full_name?: unknown } | undefined)?.full_name === 'string'
      ? (payload.repository as { full_name: string }).full_name
      : '';
    const ref = typeof payload.ref === 'string' ? payload.ref : '';
    const after = typeof payload.after === 'string' ? payload.after : '';
    const deleted = payload.deleted === true;

    if (ref.startsWith('refs/tags/')) {
      const tag = ref.slice('refs/tags/'.length);
      if (deleted || after === ZERO_SHA) {
        record('204 tag-deleted', { repo, branch: ref });
        return new Response(null, { status: 204 });
      }
      if (!FULL_SHA_RE.test(after)) {
        record('400 invalid-sha', { repo, branch: ref });
        return new Response('Bad Request', { status: 400 });
      }
      const tagRoute = matchWebhookTagRoute(routes, repo, tag);
      if (!tagRoute) {
        record('204 non-branch-ref', { repo });
        return new Response(null, { status: 204 });
      }
      const state = options.queue.enqueue({ delivery, route: tagRoute, sha: after });
      record(`202 ${state}`, { repo: tagRoute.repo, branch: `tags/${tagRoute.tagPrefix}*`, sha: after, site: tagRoute.site });
      return Response.json({ ok: true, site: tagRoute.site, sha: after, state }, { status: 202 });
    }

    if (!ref.startsWith('refs/heads/')) {
      record('204 non-branch-ref', { repo });
      return new Response(null, { status: 204 });
    }
    const branch = ref.slice('refs/heads/'.length);

    if (deleted || after === ZERO_SHA) {
      record('204 branch-deleted', { repo, branch });
      return new Response(null, { status: 204 });
    }

    if (!FULL_SHA_RE.test(after)) {
      record('400 invalid-sha', { repo, branch });
      return new Response('Bad Request', { status: 400 });
    }

    const route = matchWebhookRoute(routes, repo, branch);
    if (!route) {
      record('204 unknown-route', { repo, branch, sha: after });
      return new Response(null, { status: 204 });
    }

    const state = options.queue.enqueue({ delivery, route, sha: after });
    record(`202 ${state}`, { repo: route.repo, branch: route.branch, sha: after, site: route.site });
    return Response.json({ ok: true, site: route.site, sha: after, state }, { status: 202 });
  };
}
