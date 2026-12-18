#!/usr/bin/env bun
// Loopback-only signed GitHub webhook listener, run under pm2-admin (ecosystem.webhook.config.cjs).
// Reads the webhook secret from WEBHOOK_SECRET_FILE (default /home/floor/.config/md3io/webhook-secret)
// or WEBHOOK_SECRET. Never reads a secret from the repository and never logs the secret or body.
import { readFileSync, statSync } from 'node:fs';
import {
  createWebhookHandler,
  DEFAULT_WEBHOOK_ROUTES,
  defaultLogger,
  DeployQueue,
  type DeployRunner,
} from '../src/server/webhook-listener';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1']);
const host = (process.env.WEBHOOK_HOST ?? '127.0.0.1').trim();
if (!LOOPBACK_HOSTS.has(host)) {
  console.error(`Refusing to start: WEBHOOK_HOST must be loopback (127.0.0.1 or ::1), got "${host}".`);
  process.exit(1);
}

const port = Number(process.env.WEBHOOK_PORT ?? 4390);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`Refusing to start: invalid WEBHOOK_PORT "${process.env.WEBHOOK_PORT ?? ''}".`);
  process.exit(1);
}

const secretFile = (process.env.WEBHOOK_SECRET_FILE ?? '/home/floor/.config/md3io/webhook-secret').trim();
let secret = (process.env.WEBHOOK_SECRET ?? '').trim();
if (!secret) {
  try {
    const st = statSync(secretFile);
    if ((st.mode & 0o077) !== 0) {
      console.warn(`[webhook] warning: secret file ${secretFile} is group/world accessible (expected 0600).`);
    }
    secret = readFileSync(secretFile, 'utf8').trim();
  } catch (error) {
    console.error(`Refusing to start: cannot read webhook secret from ${secretFile}: ${(error as Error).message}`);
    process.exit(1);
  }
}
if (!secret) {
  console.error('Refusing to start: webhook secret is empty.');
  process.exit(1);
}

const runner: DeployRunner = async (argv) => {
  const proc = Bun.spawn([...argv], {
    stdout: 'inherit',
    stderr: 'inherit',
    stdin: 'ignore',
  });
  const exitCode = await proc.exited;
  return { ok: exitCode === 0, exitCode };
};

const queue = new DeployQueue(runner, defaultLogger);
const handler = createWebhookHandler({
  secret,
  routes: DEFAULT_WEBHOOK_ROUTES,
  queue,
  log: defaultLogger,
});

const server = Bun.serve({
  hostname: host,
  port,
  fetch: handler,
});

console.log(`[webhook] listening on http://${server.hostname}:${server.port}/hooks/github (${DEFAULT_WEBHOOK_ROUTES.length} routes)`);
