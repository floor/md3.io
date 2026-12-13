// Prepare a material release candidate bump before npm publish:
//   bun run material:rc <tarball: URL | path> [--base main|next] [--commit <material sha>] [--no-local] [--no-gates] [--no-push]
//   bun run material:rc --verify <version>
//
// 1. Fetches or reads the tarball, computes its npm sha512 integrity, and unpacks it to
//    ~/Code/floor/worktrees/material-npm/<version>/package.
// 2. Unless --no-local, points local ports 4301 (pm2 md3.io) and 4300 (pm2 md3.io-stable)
//    at the unpacked package via .material-local, rebuilding only material assets for 4300,
//    and restarts only those two pm2 apps.
// 3. Creates a worktree under ~/Code/floor/worktrees on chore/material-<version> from
//    origin/<base> (main for stable, next for prerelease), writes package.json, bun.lock
//    (registry form with the tarball's integrity), synced sizes/heap budgets and theme
//    generator fixture (reusing scripts/bump-material.ts), commits, pushes, and opens a
//    draft PR.
// 4. Unless --no-gates, runs the four gates (build first) on the build runner, appends the
//    results to the PR body, marks it ready, and prints a one-line review prompt.
// 5. --verify <version> exits 0 only if npm's dist.integrity equals bun.lock's on
//    chore/material-<version>.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { syncMaterialData } from './bump-material';

const scriptRoot = resolve(import.meta.dir, '..');
const VERSION_RE = /^\d+\.\d+\.\d+(-[\w.]+)?$/;
const INTEGRITY_RE = /^sha512-[A-Za-z0-9+/]+=*$/;

export interface LockPeerMeta {
  peerDependencies?: Record<string, string>;
  optionalPeers?: string[];
}

export interface BunLockMaterialEntry {
  depVersion: string;
  spec: string;
  version: string;
  resolution: string;
  meta: LockPeerMeta;
  integrity: string;
}

export interface ParsedArgs {
  verifyVersion?: string;
  tarball?: string;
  base?: 'main' | 'next';
  branch?: string;
  commit?: string;
  noLocal: boolean;
  noGates: boolean;
  noPush: boolean;
  agent?: string;
}

export function computeIntegrity(bytes: Uint8Array): string {
  return `sha512-${createHash('sha512').update(bytes).digest('base64')}`;
}

export function defaultBaseForVersion(version: string): 'main' | 'next' {
  return version.includes('-') ? 'next' : 'main';
}

export function parseArgs(argv: string[]): ParsedArgs {
  const out: ParsedArgs = { noLocal: false, noGates: false, noPush: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--verify') {
      out.verifyVersion = argv[++i];
      if (!out.verifyVersion || !VERSION_RE.test(out.verifyVersion)) throw new Error(`material:rc: invalid --verify version ${out.verifyVersion ?? '(missing)'}`);
    } else if (arg === '--base') {
      const value = argv[++i];
      if (value !== 'main' && value !== 'next') throw new Error(`material:rc: --base must be main or next, got ${value ?? '(missing)'}`);
      out.base = value;
    } else if (arg === '--branch') {
      out.branch = argv[++i];
      if (!out.branch) throw new Error('material:rc: --branch requires a branch name');
    } else if (arg === '--commit') {
      out.commit = argv[++i];
      if (!out.commit) throw new Error('material:rc: --commit requires a sha');
    } else if (arg === '--agent') {
      out.agent = argv[++i];
      if (!out.agent) throw new Error('material:rc: --agent requires a signature');
    } else if (arg === '--no-local') {
      out.noLocal = true;
    } else if (arg === '--no-gates') {
      out.noGates = true;
    } else if (arg === '--no-push') {
      out.noPush = true;
    } else if (arg.startsWith('-')) {
      throw new Error(`material:rc: unknown option ${arg}`);
    } else if (!out.tarball) {
      out.tarball = arg;
    } else {
      throw new Error(`material:rc: unexpected argument ${arg}`);
    }
  }
  if (!out.verifyVersion && !out.tarball) {
    throw new Error('usage: bun run material:rc <tarball: URL | path> [--base main|next] [--commit <sha>] [--no-local] [--no-gates] [--no-push] | --verify <version>');
  }
  return out;
}

export function extractPeerMeta(pkg: {
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
}): LockPeerMeta {
  const meta: LockPeerMeta = {};
  if (pkg.peerDependencies && Object.keys(pkg.peerDependencies).length > 0) {
    meta.peerDependencies = Object.fromEntries(Object.entries(pkg.peerDependencies).sort(([a], [b]) => a.localeCompare(b)));
  }
  const optionalPeers = Object.entries(pkg.peerDependenciesMeta ?? {})
    .filter(([, entry]) => entry?.optional === true)
    .map(([name]) => name)
    .sort((a, b) => a.localeCompare(b));
  if (optionalPeers.length > 0) meta.optionalPeers = optionalPeers;
  return meta;
}

export function formatLockMeta(meta: LockPeerMeta): string {
  const parts: string[] = [];
  if (meta.peerDependencies && Object.keys(meta.peerDependencies).length > 0) {
    const peers = Object.entries(meta.peerDependencies)
      .map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`)
      .join(', ');
    parts.push(`"peerDependencies": { ${peers} }`);
  }
  if (meta.optionalPeers && meta.optionalPeers.length > 0) {
    parts.push(`"optionalPeers": [${meta.optionalPeers.map(p => JSON.stringify(p)).join(', ')}]`);
  }
  return parts.length > 0 ? `{ ${parts.join(', ')} }` : '{}';
}

export function readBunLockMaterial(lockText: string): BunLockMaterialEntry {
  const parsed = Bun.JSONC.parse(lockText) as {
    workspaces?: Record<string, { dependencies?: Record<string, string> }>;
    packages?: Record<string, unknown>;
  };
  const depVersion = parsed.workspaces?.['']?.dependencies?.material;
  if (typeof depVersion !== 'string') throw new Error('bun.lock: missing workspaces[""].dependencies.material');
  const raw = parsed.packages?.material;
  if (!Array.isArray(raw) || raw.length !== 4) {
    throw new Error(`bun.lock: expected 4-element packages.material tuple, got ${JSON.stringify(raw)}`);
  }
  const [spec, resolution, meta, integrity] = raw;
  if (typeof spec !== 'string' || !spec.startsWith('material@')) {
    throw new Error(`bun.lock: expected packages.material[0] to be material@<version>, got ${JSON.stringify(spec)}`);
  }
  if (typeof resolution !== 'string') {
    throw new Error(`bun.lock: expected packages.material[1] to be a string, got ${JSON.stringify(resolution)}`);
  }
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    throw new Error(`bun.lock: expected packages.material[2] to be an object, got ${JSON.stringify(meta)}`);
  }
  if (typeof integrity !== 'string' || !INTEGRITY_RE.test(integrity)) {
    throw new Error(`bun.lock: expected packages.material[3] to be a sha512 integrity, got ${JSON.stringify(integrity)}`);
  }
  return {
    depVersion,
    spec,
    version: spec.slice('material@'.length),
    resolution,
    meta: meta as LockPeerMeta,
    integrity,
  };
}

export function updateBunLockMaterial(lockText: string, version: string, integrity: string, peerMeta: LockPeerMeta): string {
  if (!VERSION_RE.test(version)) throw new Error(`updateBunLockMaterial: invalid version ${version}`);
  if (!INTEGRITY_RE.test(integrity)) throw new Error(`updateBunLockMaterial: invalid integrity ${integrity}`);

  const depPattern = /^(\s*"material":\s*)"[^"]+"(,?)$/m;
  if (!depPattern.test(lockText)) throw new Error('bun.lock: could not locate dependencies.material entry');
  let updated = lockText.replace(depPattern, `$1"${version}"$2`);

  const pkgPattern = /^(\s*"material":\s*)\["material@[^"]+",\s*"[^"]*",\s*\{[^\n]*\},\s*"[^"]*"\](,?)$/m;
  if (!pkgPattern.test(updated)) throw new Error('bun.lock: could not locate packages.material tuple');
  const tuple = `["material@${version}", "", ${formatLockMeta(peerMeta)}, "${integrity}"]`;
  updated = updated.replace(pkgPattern, `$1${tuple}$2`);

  const verified = readBunLockMaterial(updated);
  if (verified.depVersion !== version || verified.version !== version || verified.integrity !== integrity) {
    throw new Error('bun.lock: updated material entry failed round-trip verification');
  }
  return updated;
}

export function verifyIntegrityMatch(lockText: string, expectedVersion: string, npmIntegrity: string): { ok: boolean; reason: string } {
  const entry = readBunLockMaterial(lockText);
  if (entry.depVersion !== expectedVersion || entry.version !== expectedVersion) {
    return { ok: false, reason: `lock pins material ${entry.version} (dep ${entry.depVersion}), expected ${expectedVersion}` };
  }
  if (entry.integrity !== npmIntegrity) {
    return { ok: false, reason: `integrity mismatch for material@${expectedVersion}: lock has ${entry.integrity}, npm has ${npmIntegrity}` };
  }
  return { ok: true, reason: `material@${expectedVersion} integrity matches (${npmIntegrity})` };
}

function run(cmd: string[], cwd: string, options: { env?: Record<string, string | undefined>; allowFail?: boolean } = {}) {
  const proc = Bun.spawnSync(cmd, {
    cwd,
    env: options.env ? { ...process.env, ...options.env } : process.env,
    stdout: 'inherit',
    stderr: 'inherit',
  });
  if (proc.exitCode !== 0 && !options.allowFail) {
    throw new Error(`command failed (${proc.exitCode}): ${cmd.join(' ')}`);
  }
  return proc;
}

function runCapture(cmd: string[], cwd: string, options: { env?: Record<string, string | undefined>; allowFail?: boolean } = {}) {
  const proc = Bun.spawnSync(cmd, {
    cwd,
    env: options.env ? { ...process.env, ...options.env } : process.env,
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const stdout = proc.stdout.toString();
  const stderr = proc.stderr.toString();
  if (proc.exitCode !== 0 && !options.allowFail) {
    const detail = stderr.trim() ? `\n${stderr.trim()}` : '';
    throw new Error(`command failed (${proc.exitCode}): ${cmd.join(' ')}${detail}`);
  }
  return { exitCode: proc.exitCode, stdout, stderr };
}

function trashIfExists(path: string): void {
  if (!existsSync(path) && !lstatSync(path, { throwIfNoEntry: false })) return;
  const res = Bun.spawnSync(['trash', path], { stdout: 'pipe', stderr: 'pipe' });
  if (res.exitCode !== 0) {
    throw new Error(`failed to trash ${path}: ${res.stderr.toString().trim()}`);
  }
}

async function fetchAndUnpackTarball(source: string, unpackRoot: string) {
  const isUrl = /^https?:\/\//.test(source);
  let bytes: Uint8Array;
  let tgzPath: string;
  let tempDir: string | null = null;
  if (isUrl) {
    const response = await fetch(source);
    if (!response.ok) throw new Error(`fetch ${source}: HTTP ${response.status}`);
    bytes = new Uint8Array(await response.arrayBuffer());
    tempDir = mkdtempSync(join(tmpdir(), 'material-rc-'));
    tgzPath = join(tempDir, basename(new URL(source).pathname) || 'material.tgz');
    writeFileSync(tgzPath, bytes);
  } else {
    tgzPath = resolve(source);
    if (!existsSync(tgzPath)) throw new Error(`tarball not found: ${tgzPath}`);
    bytes = new Uint8Array(readFileSync(tgzPath));
  }

  const integrity = computeIntegrity(bytes);
  const pkgProc = Bun.spawnSync(['tar', '-xOf', tgzPath, 'package/package.json'], { stdout: 'pipe', stderr: 'pipe' });
  if (pkgProc.exitCode !== 0) {
    throw new Error(`could not read package/package.json from ${tgzPath}: ${pkgProc.stderr.toString().trim()}`);
  }
  const pkg = JSON.parse(pkgProc.stdout.toString()) as {
    name?: string;
    version?: string;
    peerDependencies?: Record<string, string>;
    peerDependenciesMeta?: Record<string, { optional?: boolean }>;
  };
  if (pkg.name !== 'material') throw new Error(`tarball package name is ${JSON.stringify(pkg.name)}, expected "material"`);
  if (!pkg.version || !VERSION_RE.test(pkg.version)) throw new Error(`invalid tarball version ${JSON.stringify(pkg.version)}`);

  const versionDir = resolve(unpackRoot, pkg.version);
  const packageDir = resolve(versionDir, 'package');
  mkdirSync(versionDir, { recursive: true });
  if (existsSync(packageDir)) trashIfExists(packageDir);
  run(['tar', '-xzf', tgzPath, '-C', versionDir], versionDir);
  if (!existsSync(resolve(packageDir, 'dist/index.js'))) {
    throw new Error(`unpacked package at ${packageDir} has no dist/index.js`);
  }

  return {
    version: pkg.version,
    integrity,
    tgzPath,
    isUrl,
    sourceLabel: isUrl ? source : basename(tgzPath),
    packageDir,
    peerMeta: extractPeerMeta(pkg),
    cleanup: () => { if (tempDir) trashIfExists(tempDir); },
  };
}

function writeMaterialLocalFile(checkoutDir: string, packageDir: string): void {
  const ignored = Bun.spawnSync(['git', '-C', checkoutDir, 'check-ignore', '-q', '.material-local'], { stdout: 'pipe', stderr: 'pipe' });
  if (ignored.exitCode !== 0) {
    throw new Error(`.material-local is not git-ignored in ${checkoutDir}`);
  }
  writeFileSync(resolve(checkoutDir, '.material-local'), `${packageDir}\n`);
}

function swapLocalMaterialSymlink(checkoutDir: string, packageDir: string): void {
  const installed = resolve(checkoutDir, 'node_modules/material');
  const npmCopy = resolve(checkoutDir, 'node_modules/.material-npm');
  const stat = lstatSync(installed, { throwIfNoEntry: false });
  if (stat?.isSymbolicLink()) {
    unlinkSync(installed);
  } else if (stat) {
    if (existsSync(npmCopy)) trashIfExists(npmCopy);
    renameSync(installed, npmCopy);
  }
  symlinkSync(packageDir, installed, 'dir');
}

function pointLocalPorts(packageDir: string): void {
  const devCheckout = resolve(process.env.MD3_LOCAL_DEV_DIR ?? join(homedir(), 'Code/floor/md3.io'));
  const stableCheckout = resolve(process.env.MD3_LOCAL_STABLE_DIR ?? join(homedir(), 'Code/floor/worktrees/md3.io-stable'));

  // 4301 (pm2 md3.io): dev.ts reads .material-local at startup and rebuilds on its own.
  const t4301 = performance.now();
  writeMaterialLocalFile(devCheckout, packageDir);
  run(['pm2', 'restart', 'md3.io'], devCheckout);
  const ms4301 = Math.round(performance.now() - t4301);
  console.log(`local 4301 (pm2 md3.io): pointed to ${packageDir} and restarted in ${ms4301} ms`);

  // 4300 (pm2 md3.io-stable): production server.ts; link node_modules/material and rebuild only material assets.
  const t4300 = performance.now();
  writeMaterialLocalFile(stableCheckout, packageDir);
  swapLocalMaterialSymlink(stableCheckout, packageDir);
  const stableBuildScript = resolve(stableCheckout, 'scripts/build.ts');
  const hasMaterialOnlyFlag = existsSync(stableBuildScript) && readFileSync(stableBuildScript, 'utf8').includes('--material-only');
  if (hasMaterialOnlyFlag) {
    run(['bun', 'scripts/build.ts', '--material-only'], stableCheckout);
  } else {
    run(['bun', resolve(scriptRoot, 'scripts/build.ts'), '--material-only', '--root', stableCheckout], stableCheckout);
  }
  run(['pm2', 'restart', 'md3.io-stable'], stableCheckout);
  const ms4300 = Math.round(performance.now() - t4300);
  console.log(`local 4300 (pm2 md3.io-stable): rebuilt material assets and restarted in ${ms4300} ms`);
}

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

function runRemoteGates(options: {
  worktreeDir: string;
  version: string;
  integrity: string;
  tgzPath: string;
  isUrl: boolean;
  sourceUrl?: string;
}): { sha8: string; evidenceLines: string[] } {
  const runner = resolve(process.env.MD3_REMOTE_RUNNER ?? join(homedir(), '.config/team/floor/tools/remote-run.sh'));
  if (!existsSync(runner)) throw new Error(`remote runner not found: ${runner}`);
  const host = process.env.REMOTE_RUN_HOST ?? 'floor@hetzner';
  const sha = runCapture(['git', 'rev-parse', 'HEAD'], options.worktreeDir).stdout.trim();
  const sha8 = sha.slice(0, 8);

  let remoteTarballSetup: string;
  let remoteCleanup = '';
  if (options.isUrl && options.sourceUrl) {
    remoteTarballSetup = `tgz=$(mktemp "\${TMPDIR:-/tmp}/material-rc.XXXXXX.tgz") && curl -fsSL ${shellQuote(options.sourceUrl)} -o "$tgz"`;
    remoteCleanup = 'rm -f "$tgz"';
  } else {
    const remoteName = `material-rc-${options.version}-${process.pid}.tgz`;
    run(['ssh', '-o', 'BatchMode=yes', host, 'mkdir -p ~/worktrees/.bundles'], options.worktreeDir);
    run(['scp', '-q', '-o', 'BatchMode=yes', options.tgzPath, `${host}:worktrees/.bundles/${remoteName}`], options.worktreeDir);
    remoteTarballSetup = `tgz="$HOME/worktrees/.bundles/${remoteName}"`;
    remoteCleanup = `rm -f "$HOME/worktrees/.bundles/${remoteName}"`;
  }

  const remoteScript = [
    'set -euo pipefail',
    `cleanup_tgz() { ${remoteCleanup || ':'}; }`,
    'trap cleanup_tgz EXIT',
    'if ! bun install --frozen-lockfile 2>/dev/null; then',
    `  ${remoteTarballSetup}`,
    `  actual="sha512-$(openssl dgst -sha512 -binary "$tgz" | openssl base64 -A)"`,
    `  [ "$actual" = ${shellQuote(options.integrity)} ] || { echo "tarball integrity mismatch: $actual" >&2; exit 1; }`,
    '  git show HEAD~1:package.json > package.json',
    '  git show HEAD~1:bun.lock > bun.lock',
    '  bun install --frozen-lockfile',
    '  git checkout HEAD -- package.json bun.lock',
    '  rm -rf node_modules/material && mkdir -p node_modules/material',
    '  tar -xzf "$tgz" --strip-components=1 -C node_modules/material',
    'fi',
    'bun run build',
    'bun run typecheck',
    'bun test test/',
    'bun run docs:check',
    'bun run test:browser',
  ].join('\n');

  const proc = runCapture(
    ['bash', runner, options.worktreeDir, 'bash', '-c', remoteScript],
    options.worktreeDir,
    { env: { REMOTE_RUN_NO_INSTALL: '1', REMOTE_RUN_GATE: `material-rc-${options.version}` } },
  );
  const output = `${proc.stdout}\n${proc.stderr}`;
  process.stdout.write(proc.stdout);
  process.stderr.write(proc.stderr);

  const testLine = output.match(/(\d+\s+pass[\s\S]{0,40}?\d+\s+fail)/)?.[1]?.replace(/\s+/g, ' ') ?? 'passed';
  const docsLine = output.match(/(\d+\s+pages?,\s+0\s+failures?)/)?.[1] ?? 'passed';
  return {
    sha8,
    evidenceLines: [
      `Run on \`${sha8}\`:`,
      '- `bun run build`: clean',
      '- `bun run typecheck`: clean',
      `- \`bun test test/\`: ${testLine}`,
      `- \`bun run docs:check\`: ${docsLine}`,
      '- `bun run test:browser`: exit 0',
    ],
  };
}

async function verifyCommand(version: string, branchOverride?: string): Promise<void> {
  const response = await fetch(`https://registry.npmjs.org/material/${encodeURIComponent(version)}`);
  if (!response.ok) {
    console.error(`verify: npm registry answered HTTP ${response.status} for material@${version}`);
    process.exit(1);
  }
  const meta = await response.json() as { dist?: { integrity?: string } };
  const npmIntegrity = meta.dist?.integrity;
  if (!npmIntegrity || !INTEGRITY_RE.test(npmIntegrity)) {
    console.error(`verify: missing dist.integrity on npm for material@${version}`);
    process.exit(1);
  }

  const branch = branchOverride ?? `chore/material-${version}`;
  const repoDir = resolve(process.env.MD3_REPO_DIR ?? scriptRoot);
  runCapture(['git', '-C', repoDir, 'fetch', 'origin', branch], repoDir, { allowFail: true });

  let lockText: string | null = null;
  for (const ref of [`refs/remotes/origin/${branch}`, `refs/heads/${branch}`]) {
    const show = runCapture(['git', '-C', repoDir, 'show', `${ref}:bun.lock`], repoDir, { allowFail: true });
    if (show.exitCode === 0) {
      lockText = show.stdout;
      break;
    }
  }
  if (!lockText) {
    console.error(`verify: could not read bun.lock from branch ${branch}`);
    process.exit(1);
  }

  const result = verifyIntegrityMatch(lockText, version, npmIntegrity);
  if (result.ok) {
    console.log(`verify: OK — ${result.reason}`);
    process.exit(0);
  }
  console.error(`verify: FAIL — ${result.reason}`);
  process.exit(1);
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.verifyVersion) {
    await verifyCommand(args.verifyVersion, args.branch);
    return;
  }

  const unpackRoot = resolve(process.env.MD3_MATERIAL_NPM_DIR ?? join(homedir(), 'Code/floor/worktrees/material-npm'));
  const worktreesRoot = resolve(process.env.MD3_WORKTREES_DIR ?? join(homedir(), 'Code/floor/worktrees'));
  const repoDir = resolve(process.env.MD3_REPO_DIR ?? scriptRoot);

  // 1. Fetch, compute integrity, unpack.
  const fetched = await fetchAndUnpackTarball(args.tarball!, unpackRoot);
  try {
    console.log(`material:rc: material@${fetched.version}`);
    console.log(`integrity:   ${fetched.integrity}`);
    console.log(`unpacked:    ${fetched.packageDir}`);

    // 2. Local look (unless --no-local).
    if (!args.noLocal) {
      pointLocalPorts(fetched.packageDir);
    }

    // 3. Final bump commit in a fresh worktree.
    const base = args.base ?? defaultBaseForVersion(fetched.version);
    const branch = args.branch ?? `chore/material-${fetched.version}`;
    const worktreeSlug = branch.replace(/[^a-zA-Z0-9._-]+/g, '-');
    const worktreeDir = resolve(worktreesRoot, `md3io-rc-${worktreeSlug}`);
    if (existsSync(worktreeDir)) {
      throw new Error(`worktree already exists: ${worktreeDir} (remove it first with git worktree remove)`);
    }
    run(['git', '-C', repoDir, 'fetch', 'origin', base], repoDir);
    run(['git', '-C', repoDir, 'worktree', 'add', '-b', branch, worktreeDir, `origin/${base}`], repoDir);

    // Install base deps from the existing lockfile, then swap in the candidate tarball bytes.
    run(['bun', 'install', '--frozen-lockfile'], worktreeDir);
    const wtMaterial = resolve(worktreeDir, 'node_modules/material');
    trashIfExists(wtMaterial);
    cpSync(fetched.packageDir, wtMaterial, { recursive: true });

    // Update package.json and bun.lock in registry form with the tarball's integrity.
    const pkgPath = resolve(worktreeDir, 'package.json');
    const pkgText = readFileSync(pkgPath, 'utf8');
    const nextPkgText = pkgText.replace(/("material":\s*)"[^"]+"/, `$1"${fetched.version}"`);
    if (nextPkgText === pkgText && !pkgText.includes(`"material": "${fetched.version}"`)) {
      throw new Error('package.json: could not update dependencies.material');
    }
    writeFileSync(pkgPath, nextPkgText);

    const lockPath = resolve(worktreeDir, 'bun.lock');
    const nextLock = updateBunLockMaterial(readFileSync(lockPath, 'utf8'), fetched.version, fetched.integrity, fetched.peerMeta);
    writeFileSync(lockPath, nextLock);

    // Reuse bump-material.ts for sizes:sync, sizes, heap-budgets:sync and the theme generator fixture.
    const { commit } = await syncMaterialData(worktreeDir, { version: fetched.version, commit: args.commit });

    const agent = args.agent ?? process.env.MD3_AGENT_SIGNATURE ?? process.env.AGENT_SIGNATURE;
    const commitLines = [
      `chore(deps): material ${fetched.version}`,
      '',
      `Prepared from the release candidate tarball (${fetched.sourceLabel}).`,
      `Integrity: ${fetched.integrity}`,
      `Material commit: ${commit}`,
    ];
    if (agent) commitLines.push('', `Agent: ${agent}`);

    run(['git', 'add', '-A'], worktreeDir);
    run(['git', 'commit', '-m', commitLines.join('\n')], worktreeDir);
    const headSha = runCapture(['git', 'rev-parse', '--short=8', 'HEAD'], worktreeDir).stdout.trim();
    console.log(`committed ${branch} @ ${headSha} in ${worktreeDir}`);

    const prBodyLines = [
      '## Summary',
      '',
      `Updates \`material\` to \`${fetched.version}\` from the release candidate tarball.`,
      '',
      `- Tarball: \`${fetched.sourceLabel}\``,
      `- Integrity: \`${fetched.integrity}\``,
      `- Material commit: \`${commit}\``,
      '',
      '## Changes',
      '',
      `- \`package.json\` and \`bun.lock\`: \`material@${fetched.version}\` with tarball sha512 integrity`,
      '- Synced `data/material-sizes.md`, `data/sizes.json`, `data/heap-budgets.json`, and theme generator fixture',
    ];
    if (agent) prBodyLines.push('', `**Agent:** ${agent}`);
    const prBody = `${prBodyLines.join('\n')}\n`;

    let prUrl = '';
    if (!args.noPush) {
      run(['git', 'push', '-u', 'origin', branch], worktreeDir);
      const prProc = runCapture([
        'gh', 'pr', 'create', '--draft',
        '--base', base,
        '--head', branch,
        '--title', `chore(deps): material ${fetched.version}`,
        '--body', prBody,
      ], worktreeDir);
      prUrl = prProc.stdout.trim();
      console.log(`opened draft PR: ${prUrl}`);
    } else {
      console.log('--no-push: skipped push and draft PR creation');
    }

    // 4. Gates (unless --no-gates).
    if (!args.noGates) {
      const gates = runRemoteGates({
        worktreeDir,
        version: fetched.version,
        integrity: fetched.integrity,
        tgzPath: fetched.tgzPath,
        isUrl: fetched.isUrl,
        sourceUrl: fetched.isUrl ? args.tarball : undefined,
      });
      if (prUrl) {
        const evidenceSection = `\n## Evidence\n\n${gates.evidenceLines.join('\n')}\n`;
        const finalBody = agent
          ? prBody.replace(`\n**Agent:** ${agent}\n`, `${evidenceSection}\n**Agent:** ${agent}\n`)
          : `${prBody}${evidenceSection}`;
        run(['gh', 'pr', 'edit', prUrl, '--body', finalBody], worktreeDir);
        run(['gh', 'pr', 'ready', prUrl], worktreeDir);
      }
      console.log(`review ready: ${prUrl || branch} (material ${fetched.version}, head ${gates.sha8}, four gates green) — request cross-lab review.`);
    }
  } finally {
    fetched.cleanup();
  }
}

if (import.meta.main) {
  await main();
}
