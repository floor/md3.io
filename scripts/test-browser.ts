// Run the browser checks in parallel groups, balanced by the measured duration of
// each script (server runner, 2026-12-11; the timing table is in the PR).
// `bun run test:browser` calls this; `bun run test:browser:serial` keeps the old
// one-by-one chain, and every check still passes on its own. Two long checks run
// in shards through the subset options they already have, so no group is held
// up by one script: check-accessibility takes a list of slugs, and
// check-tabs-batches takes CHECK_TABS_ONLY_BATCH. Each shard keeps its own
// server on an ephemeral port and its own screenshots under analysis/.
// A failure never hides: each task's output is prefixed with its name, every
// failure is named again at the end, and the exit code is non-zero if any fail.
//
// Two parallel suites on one machine overload it: today two 4-group runs at once
// crashed a tab in one of them. The runner therefore holds a machine-wide lock
// for the whole run (TEST_BROWSER_LOCK=off skips it): a second suite waits,
// printing that it is waiting, instead of starting. Gate runs on the shared
// runner should still reserve the whole machine when they can (the runner
// wrapper's alone mode), because this lock only covers suites started through
// this script.
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { eligibleTabComponents } from './check-tabs-eligible';

const lockDir = join(tmpdir(), 'md3io-test-browser.lock');
const ownerFile = join(lockDir, 'owner');
const releaseLock = () => { try { rmSync(lockDir, { recursive: true, force: true }); } catch { /* already gone */ } };
const errorCode = (error: unknown): string | undefined => (error as NodeJS.ErrnoException | undefined)?.code;
/** Whether the lock's owner is gone: only a dead pid (ESRCH) says so. A missing or
 *  empty owner file means the owner is still starting, unless the lock is old. */
function ownerGone(): boolean {
  let pid: number | undefined;
  try {
    pid = Number(readFileSync(ownerFile, 'utf8').split('\n')[0]);
  } catch (error) {
    if (errorCode(error) !== 'ENOENT') throw error;
  }
  if (pid !== undefined && Number.isInteger(pid) && pid > 0) {
    try { process.kill(pid, 0); return false; }
    catch (error) { return errorCode(error) === 'ESRCH'; }
  }
  try { return Date.now() - statSync(lockDir).mtimeMs > 60_000; }
  catch { return true; }
}

async function acquireLock(): Promise<void> {
  if (process.env.TEST_BROWSER_LOCK === 'off') return;
  let waited = false;
  for (;;) {
    try {
      mkdirSync(lockDir);
    } catch (error) {
      // Only "already there" means held; every other failure is real and surfaces.
      if (errorCode(error) !== 'EEXIST') throw error;
      if (ownerGone()) { releaseLock(); continue; }
      if (!waited) { console.log('test:browser: another browser suite is already running on this machine; waiting for it to finish'); waited = true; }
      await Bun.sleep(5_000);
      continue;
    }
    writeFileSync(ownerFile, `${process.pid}\n${new Date().toISOString()}\n${process.cwd()}\n`);
    process.on('exit', releaseLock);
    if (waited) console.log('test:browser: the other suite finished; starting now');
    return;
  }
}

const root = resolve(import.meta.dir, '..');

type Task = { id: string; script: string; args: string[]; env: Record<string, string>; seconds: number };
const task = (script: string, seconds: number, extra: Partial<Task> = {}): Task =>
  ({ id: script, script, args: [], env: {}, seconds, ...extra });

// One serial run's measured seconds per script, in the chain's original order.
// The figures only balance the groups; every check runs in full either way.
const SINGLES: [string, number][] = [
  ['check-colour-lab', 14], ['check-browser', 248], ['check-site-navigation', 297],
  ['check-catalog', 89], ['check-playgrounds', 40], ['check-actions', 54],
  ['check-checkbox', 16], ['check-selection', 74], ['check-navigation-components', 44], ['check-docked-drawer', 12],
  ['check-navigation', 66], ['check-containment', 31], ['check-communication', 59],
  ['check-search', 8], ['check-styles', 27], ['check-docs', 110],
  ['check-scenarios', 100], ['check-home-release', 35], ['check-next-preview', 32], ['check-carousel-first-paint', 12],
  ['check-ssr-upgrade', 10],
  ['check-device-frames', 20], ['check-builder', 20],
];
const ACCESSIBILITY_SECONDS = 923, ACCESSIBILITY_SHARDS = 6;
const TABS_SECONDS = 429, TABS_BATCH_SIZE = 6;

function tasks(): Task[] {
  const list = SINGLES.map(([name, seconds]) => task(name, seconds));
  const slugs = readdirSync(resolve(root, 'data/accessibility')).map(name => name.replace(/\.json$/, '')).sort();
  const perShard = Math.ceil(slugs.length / ACCESSIBILITY_SHARDS);
  for (let shard = 0; shard * perShard < slugs.length; shard++) {
    const mine = slugs.slice(shard * perShard, (shard + 1) * perShard);
    list.push(task('check-accessibility', Math.round(ACCESSIBILITY_SECONDS * mine.length / slugs.length), {
      id: `check-accessibility#${shard + 1}`, args: mine,
    }));
  }
  const eligible = eligibleTabComponents().length;
  const batches = Math.ceil(eligible / TABS_BATCH_SIZE);
  for (let batch = 1; batch <= batches; batch++) {
    list.push(task('check-tabs-batches', Math.round(TABS_SECONDS / batches), {
      id: `check-tabs-batches#${batch}`, env: { CHECK_TABS_ONLY_BATCH: String(batch) },
    }));
  }
  return list;
}

const jobsArg = process.argv.find(arg => arg.startsWith('--jobs='));
const jobs = Math.max(1, Math.min(32, Number(jobsArg?.slice('--jobs='.length) ?? process.env.TEST_BROWSER_JOBS ?? 4) || 4));

/** Longest first into the lightest group, so the groups finish together. */
function groups(all: Task[], count: number): Task[][] {
  const buckets: Task[][] = Array.from({ length: count }, () => []);
  const loads = buckets.map(() => 0);
  for (const item of [...all].sort((a, b) => b.seconds - a.seconds)) {
    const lightest = loads.indexOf(Math.min(...loads));
    buckets[lightest]!.push(item);
    loads[lightest]! += item.seconds;
  }
  return buckets;
}

type Result = { id: string; script: string; seconds: number; code: number };

async function forward(stream: ReadableStream<Uint8Array>, name: string, write: (text: string) => void): Promise<void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    pending += decoder.decode(value, { stream: true });
    const lines = pending.split('\n');
    pending = lines.pop() ?? '';
    for (const line of lines) write(`[${name}] ${line}\n`);
  }
  pending += decoder.decode();
  if (pending) write(`[${name}] ${pending}\n`);
}

async function runTask(item: Task): Promise<Result> {
  const started = performance.now();
  const proc = Bun.spawn([process.execPath, resolve(root, `scripts/${item.script}.ts`), ...item.args], {
    cwd: root,
    env: { ...process.env, ...item.env },
    stdin: 'ignore',
    stdout: 'pipe',
    stderr: 'pipe',
  });
  await Promise.all([
    forward(proc.stdout, item.id, text => process.stdout.write(text)),
    forward(proc.stderr, item.id, text => process.stderr.write(text)),
  ]);
  const code = await proc.exited;
  const seconds = (performance.now() - started) / 1000;
  console.log(`[${item.id}] ${code === 0 ? 'passed' : `FAILED (exit ${code})`} in ${seconds.toFixed(1)}s`);
  return { id: item.id, script: item.script, seconds, code };
}

await acquireLock();
const all = tasks();
const buckets = groups(all, jobs);
console.log(`test:browser: ${all.length} tasks (${SINGLES.length + 2} scripts, two of them sharded) in ${buckets.length} parallel groups (jobs=${jobs})`);
buckets.forEach((bucket, index) => console.log(`  group ${index + 1}: ${bucket.map(item => item.id).join(', ')}`));
const started = performance.now();
const results = (await Promise.all(buckets.map(async bucket => {
  const done: Result[] = [];
  for (const item of bucket) done.push(await runTask(item));
  return done;
}))).flat();
const wall = (performance.now() - started) / 1000;

console.log('\ntest:browser results:');
for (const item of all) {
  const result = results.find(r => r.id === item.id)!;
  console.log(`  ${result.id}: ${result.code === 0 ? 'pass' : `FAIL (exit ${result.code})`}, ${result.seconds.toFixed(1)}s`);
}
console.log(`  wall: ${wall.toFixed(1)}s`);
const failed = results.filter(r => r.code !== 0);
if (failed.length) {
  console.error(`test:browser: ${failed.length} failed: ${failed.map(r => r.id).join(', ')}`);
  process.exit(1);
}
console.log(`test:browser: all ${all.length} tasks passed in ${wall.toFixed(1)}s`);
