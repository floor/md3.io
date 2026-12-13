// Prepare a material release candidate bump before npm publish:
//   bun run material:rc <tarball: https URL | path> [--base main|next] [--commit <material sha>] [--agent "<model> · <role>"] [--no-local] [--no-gates] [--no-push]
//   bun run material:rc --verify <version> [--head <40-char sha>]
//
// 1. Snapshots the tarball once (HTTPS download or local file), computes its npm sha512
//    integrity, validates every tar member (regular files/directories under package/ only),
//    extracts into a private staging directory, and promotes to
//    ~/Code/floor/worktrees/material-npm/<version>/package.
// 2. Unless --no-local, points local ports 4301 (pm2 md3.io) and 4300 (pm2 md3.io-stable)
//    at the unpacked package via .material-local, rebuilding only material assets for 4300,
//    and restarts only those two pm2 apps.
// 3. Creates a worktree under ~/Code/floor/worktrees on chore/material-<version> from
//    origin/<base> (main for stable, next for prerelease), writes package.json, bun.lock
//    (registry form with the tarball's integrity), installs the full candidate dependency
//    graph via a temporary file locator for material only, syncs sizes/heap budgets and
//    theme generator fixture (reusing scripts/bump-material.ts), commits (requiring an
//    Agent signature before publish), pushes, and opens a draft PR.
// 4. Unless --no-gates, runs the four gates (build first) on the build runner against the
//    candidate's full lockfile using a temporary file locator for material only, appends
//    the results to the PR body, marks it ready, and prints a one-line review prompt.
// 5. --verify <version> fails closed: fetches origin's chore/material-<version>, requires
//    FETCH_HEAD to equal MATERIAL_RC_VERIFY_HEAD (or --head), reads bun.lock at that exact
//    commit, and exits 0 only if npm's dist.integrity equals the registry-form lock entry.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { syncMaterialData } from './bump-material';

const scriptRoot = resolve(import.meta.dir, '..');
const VERSION_RE = /^\d+\.\d+\.\d+(-[\w.]+)?$/;
const INTEGRITY_RE = /^sha512-[A-Za-z0-9+/]+=*$/;
const FULL_SHA_RE = /^[0-9a-f]{40}$/;
const SAFE_ARTIFACT_RE = /^[A-Za-z0-9._-]+\.tgz$/;
const AGENT_SIGNATURE_RE = /^[^\r\n·]+ · [^\r\n·]+$/;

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
  verifyHead?: string;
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

export function classifyTarballSource(source: string): { kind: 'https'; url: URL } | { kind: 'local'; path: string } {
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(source)) {
    const url = new URL(source);
    if (url.protocol !== 'https:') {
      throw new Error(`material:rc: only https:// URLs or local file paths are allowed (got ${url.protocol})`);
    }
    return { kind: 'https', url };
  }
  return { kind: 'local', path: resolve(source) };
}

export function sanitizeArtifactName(source: string, version: string): string {
  const classified = classifyTarballSource(source);
  const rawName = classified.kind === 'https' ? basename(classified.url.pathname) : basename(classified.path);
  return SAFE_ARTIFACT_RE.test(rawName) ? rawName : `material-${version}.tgz`;
}

export function validateAgentSignature(agent: string | undefined): string {
  const trimmed = agent?.trim() ?? '';
  if (!trimmed || !AGENT_SIGNATURE_RE.test(trimmed)) {
    throw new Error('material:rc: a valid Agent signature ("<model> · <role>") is required when publishing (pass --agent or set MD3_AGENT_SIGNATURE)');
  }
  return trimmed;
}

export function validateTarballMembers(verboseListing: string, pathListing: string): void {
  const verboseLines = verboseListing.split(/\r?\n/).map(line => line.trimEnd()).filter(Boolean);
  const pathLines = pathListing.split(/\r?\n/).map(line => line.trimEnd()).filter(Boolean);
  if (verboseLines.length === 0 || pathLines.length === 0) {
    throw new Error('tarball validation failed: archive is empty');
  }
  if (verboseLines.length !== pathLines.length) {
    throw new Error(`tarball validation failed: listing mismatch (${verboseLines.length} verbose vs ${pathLines.length} paths)`);
  }
  let hasPackageJson = false;
  for (let i = 0; i < pathLines.length; i++) {
    const modeChar = verboseLines[i]![0];
    const memberPath = pathLines[i]!;
    if (modeChar !== '-' && modeChar !== 'd') {
      throw new Error(`tarball validation failed: disallowed member type "${modeChar}" for ${memberPath}`);
    }
    if (memberPath.includes('\0') || memberPath.startsWith('/') || /^[A-Za-z]:/.test(memberPath)) {
      throw new Error(`tarball validation failed: disallowed member path ${memberPath}`);
    }
    const normalized = memberPath.startsWith('./') ? memberPath.slice(2) : memberPath;
    const segments = normalized.split('/').filter(Boolean);
    if (segments.length === 0 || segments.includes('..') || segments[0] !== 'package') {
      throw new Error(`tarball validation failed: member outside package/: ${memberPath}`);
    }
    if (normalized === 'package/package.json') hasPackageJson = true;
  }
  if (!hasPackageJson) {
    throw new Error('tarball validation failed: missing package/package.json');
  }
}

export function parseArgs(argv: string[]): ParsedArgs {
  const out: ParsedArgs = { noLocal: false, noGates: false, noPush: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--verify') {
      out.verifyVersion = argv[++i];
      if (!out.verifyVersion || !VERSION_RE.test(out.verifyVersion)) throw new Error(`material:rc: invalid --verify version ${out.verifyVersion ?? '(missing)'}`);
    } else if (arg === '--head') {
      out.verifyHead = argv[++i];
      if (!out.verifyHead || !FULL_SHA_RE.test(out.verifyHead)) throw new Error(`material:rc: --head must be a 40-character lowercase hex sha, got ${out.verifyHead ?? '(missing)'}`);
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
    throw new Error('usage: bun run material:rc <tarball: https URL | path> [--base main|next] [--commit <sha>] [--agent "<model> · <role>"] [--no-local] [--no-gates] [--no-push] | --verify <version> [--head <sha>]');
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
    throw new Error(`bun.lock: expected 4-element registry packages.material tuple, got ${JSON.stringify(raw)}`);
  }
  const [spec, resolution, meta, integrity] = raw;
  if (typeof spec !== 'string' || !spec.startsWith('material@')) {
    throw new Error(`bun.lock: expected packages.material[0] to be material@<version>, got ${JSON.stringify(spec)}`);
  }
  if (resolution !== '') {
    throw new Error(`bun.lock: expected empty registry resolution in packages.material[1], got ${JSON.stringify(resolution)}`);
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

/** Rewrite only the material entry in package.json and bun.lock to a local file tarball locator for frozen installs before npm publish. */
export function rewriteForFileLocator(pkgText: string, lockText: string, relativeTarballPath: string): { pkgText: string; lockText: string } {
  const entry = readBunLockMaterial(lockText);
  const depSpec = `file:${relativeTarballPath}`;
  const nextPkg = pkgText.replace(/^(\s*"material":\s*)"[^"]+"(,?)$/m, `$1"${depSpec}"$2`);
  if (nextPkg === pkgText) throw new Error('package.json: could not rewrite dependencies.material to file locator');

  const depPattern = /^(\s*"material":\s*)"[^"]+"(,?)$/m;
  const pkgPattern = /^(\s*"material":\s*)\["material@[^"]+",\s*"[^"]*",\s*\{[^\n]*\},\s*"[^"]*"\](,?)$/m;
  if (!depPattern.test(lockText) || !pkgPattern.test(lockText)) {
    throw new Error('bun.lock: could not rewrite material entry to file locator');
  }
  const tuple = `["material@${relativeTarballPath}", ${formatLockMeta(entry.meta)}, "${entry.integrity}"]`;
  const nextLock = lockText
    .replace(depPattern, `$1"${depSpec}"$2`)
    .replace(pkgPattern, `$1${tuple}$2`);
  return { pkgText: nextPkg, lockText: nextLock };
}

export function resolveVerifiedHead(fetchedHead: string, expectedHead: string | undefined): string {
  const expected = expectedHead?.trim() ?? '';
  if (!FULL_SHA_RE.test(expected)) {
    throw new Error('verify: expected full 40-character head sha is required via MATERIAL_RC_VERIFY_HEAD or --head');
  }
  const fetched = fetchedHead.trim();
  if (!FULL_SHA_RE.test(fetched)) {
    throw new Error(`verify: fetched head is not a valid 40-character sha: ${JSON.stringify(fetched)}`);
  }
  if (fetched !== expected) {
    throw new Error(`verify: fetched ref head ${fetched} does not match expected head ${expected}`);
  }
  return fetched;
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

export async function fetchAndStageTarball(source: string, unpackRoot: string) {
  const classified = classifyTarballSource(source);
  const tempDir = mkdtempSync(join(tmpdir(), 'material-rc-'));
  const snapshotPath = join(tempDir, 'candidate.tgz');

  try {
    let bytes: Uint8Array;
    if (classified.kind === 'https') {
      const response = await fetch(classified.url);
      if (!response.ok) throw new Error(`fetch tarball failed: HTTP ${response.status}`);
      bytes = new Uint8Array(await response.arrayBuffer());
    } else {
      if (!existsSync(classified.path)) throw new Error(`tarball not found: ${classified.path}`);
      bytes = new Uint8Array(readFileSync(classified.path));
    }

    // Snapshot once into a private temp directory; all subsequent hashing, validation,
    // extraction and gate transfers operate exclusively on this immutable snapshot.
    writeFileSync(snapshotPath, bytes, { mode: 0o600 });
    const integrity = computeIntegrity(bytes);

    // Validate all archive members before extracting anything.
    const verboseList = runCapture(['tar', '-tvzf', snapshotPath], tempDir).stdout;
    const pathList = runCapture(['tar', '-tzf', snapshotPath], tempDir).stdout;
    validateTarballMembers(verboseList, pathList);

    const pkgJsonText = runCapture(['tar', '-xOf', snapshotPath, 'package/package.json'], tempDir).stdout;
    const pkg = JSON.parse(pkgJsonText) as {
      name?: string;
      version?: string;
      peerDependencies?: Record<string, string>;
      peerDependenciesMeta?: Record<string, { optional?: boolean }>;
    };
    if (pkg.name !== 'material') throw new Error(`tarball package name is ${JSON.stringify(pkg.name)}, expected "material"`);
    if (!pkg.version || !VERSION_RE.test(pkg.version)) throw new Error(`invalid tarball version ${JSON.stringify(pkg.version)}`);

    const versionDir = resolve(unpackRoot, pkg.version);
    mkdirSync(versionDir, { recursive: true });
    const stagingDir = mkdtempSync(join(versionDir, '.staging-'));
    const stagedPackage = join(stagingDir, 'package');
    const packageDir = resolve(versionDir, 'package');

    try {
      run(['tar', '-xzf', snapshotPath, '-C', stagingDir], stagingDir);
      if (!existsSync(resolve(stagedPackage, 'dist/index.js')) || !existsSync(resolve(stagedPackage, 'package.json'))) {
        throw new Error(`staged package at ${stagedPackage} is missing dist/index.js or package.json`);
      }
      const previousBackup = join(stagingDir, 'previous');
      if (existsSync(packageDir)) renameSync(packageDir, previousBackup);
      renameSync(stagedPackage, packageDir);
      trashIfExists(stagingDir);
    } catch (error) {
      trashIfExists(stagingDir);
      throw error;
    }

    return {
      version: pkg.version,
      integrity,
      snapshotPath,
      artifactName: sanitizeArtifactName(source, pkg.version),
      packageDir,
      peerMeta: extractPeerMeta(pkg),
      cleanup: () => { trashIfExists(tempDir); },
    };
  } catch (error) {
    trashIfExists(tempDir);
    throw error;
  }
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

/** Install the candidate's full dependency graph using a temporary file locator for material only, then restore package.json and bun.lock. */
export function installWithFileLocator(worktreeDir: string, snapshotPath: string, version: string): void {
  const relTgz = `./.material-rc-${version}.tgz`;
  const tempTgz = resolve(worktreeDir, relTgz);
  const pkgPath = resolve(worktreeDir, 'package.json');
  const lockPath = resolve(worktreeDir, 'bun.lock');
  const originalPkg = readFileSync(pkgPath, 'utf8');
  const originalLock = readFileSync(lockPath, 'utf8');

  try {
    copyFileSync(snapshotPath, tempTgz);
    const rewritten = rewriteForFileLocator(originalPkg, originalLock, relTgz);
    writeFileSync(pkgPath, rewritten.pkgText);
    writeFileSync(lockPath, rewritten.lockText);
    run(['bun', 'install', '--frozen-lockfile'], worktreeDir);
  } finally {
    writeFileSync(pkgPath, originalPkg);
    writeFileSync(lockPath, originalLock);
    trashIfExists(tempTgz);
  }
}

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

function runRemoteGates(options: {
  worktreeDir: string;
  version: string;
  integrity: string;
  snapshotPath: string;
}): { sha8: string; evidenceLines: string[] } {
  const runner = resolve(process.env.MD3_REMOTE_RUNNER ?? join(homedir(), '.config/team/floor/tools/remote-run.sh'));
  if (!existsSync(runner)) throw new Error(`remote runner not found: ${runner}`);
  const host = process.env.REMOTE_RUN_HOST ?? 'floor@hetzner';
  const sha = runCapture(['git', 'rev-parse', 'HEAD'], options.worktreeDir).stdout.trim();
  const sha8 = sha.slice(0, 8);

  // Transfer the validated local snapshot so no signed URL or transport secret is sent to the runner.
  const remoteName = `material-rc-${options.version}-${process.pid}.tgz`;
  run(['ssh', '-o', 'BatchMode=yes', host, 'mkdir -p ~/worktrees/.bundles'], options.worktreeDir);
  run(['scp', '-q', '-o', 'BatchMode=yes', options.snapshotPath, `${host}:worktrees/.bundles/${remoteName}`], options.worktreeDir);

  const relTgz = `./.material-rc-${options.version}.tgz`;
  const remoteScript = [
    'set -euo pipefail',
    `src_tgz="$HOME/worktrees/.bundles/${remoteName}"`,
    `local_tgz=${shellQuote(relTgz)}`,
    'cleanup_tgz() { rm -f "$src_tgz" "$local_tgz"; }',
    'trap cleanup_tgz EXIT',
    'if ! bun install --frozen-lockfile 2>/dev/null; then',
    '  actual="sha512-$(openssl dgst -sha512 -binary "$src_tgz" | openssl base64 -A)"',
    `  [ "$actual" = ${shellQuote(options.integrity)} ] || { echo "tarball integrity mismatch: $actual" >&2; exit 1; }`,
    `  python3 -c 'import sys, tarfile; tf = tarfile.open(sys.argv[1], "r:gz"); members = tf.getmembers(); assert members, "empty archive"; has_pkg = False\nfor m in members:\n  assert m.isfile() or m.isdir(), f"disallowed member type: {m.name}"\n  norm = m.name[2:] if m.name.startswith("./") else m.name\n  parts = [p for p in norm.split("/") if p]\n  assert not norm.startswith("/") and ".." not in parts and parts and parts[0] == "package", f"disallowed member path: {m.name}"\n  if norm == "package/package.json": has_pkg = True\nassert has_pkg, "missing package/package.json"' "$src_tgz"`,
    '  cp "$src_tgz" "$local_tgz"',
    `  bun -e 'const fs = require("node:fs"); const rel = process.argv[1]; const pkg = fs.readFileSync("package.json", "utf8"); const lock = fs.readFileSync("bun.lock", "utf8"); const parsed = Bun.JSONC.parse(lock); const entry = parsed.packages.material; if (!Array.isArray(entry) || entry.length !== 4 || entry[1] !== "") throw new Error("unexpected registry lock entry"); const meta = entry[2]; const parts = []; if (meta.peerDependencies && Object.keys(meta.peerDependencies).length) parts.push("\"peerDependencies\": { " + Object.entries(meta.peerDependencies).map(([k, v]) => JSON.stringify(k) + ": " + JSON.stringify(v)).join(", ") + " }"); if (meta.optionalPeers && meta.optionalPeers.length) parts.push("\"optionalPeers\": [" + meta.optionalPeers.map(p => JSON.stringify(p)).join(", ") + "]"); const metaStr = parts.length ? "{ " + parts.join(", ") + " }" : "{}"; fs.writeFileSync("package.json", pkg.replace(/^(\\s*"material":\\s*)"[^"]+"(,?)$/m, "$1\\"file:" + rel + "\\"$2")); fs.writeFileSync("bun.lock", lock.replace(/^(\\s*"material":\\s*)"[^"]+"(,?)$/m, "$1\\"file:" + rel + "\\"$2").replace(/^(\\s*"material":\\s*)\\["material@[^"]+",\\s*"[^"]*",\\s*\\{[^\\n]*\\},\\s*"[^"]*"\\](,?)$/m, "$1[\\"material@" + rel + "\\", " + metaStr + ", \\"" + entry[3] + "\\"]$2"));' "$local_tgz"`,
    '  bun install --frozen-lockfile',
    '  git checkout HEAD -- package.json bun.lock',
    '  rm -f "$local_tgz"',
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

async function verifyCommand(version: string, branchOverride?: string, headOverride?: string): Promise<void> {
  const expectedHead = headOverride ?? process.env.MATERIAL_RC_VERIFY_HEAD;
  if (!expectedHead || !FULL_SHA_RE.test(expectedHead.trim())) {
    console.error('verify: FAIL — MATERIAL_RC_VERIFY_HEAD (or --head <40-char sha>) is required');
    process.exit(1);
  }

  const response = await fetch(`https://registry.npmjs.org/material/${encodeURIComponent(version)}`);
  if (!response.ok) {
    console.error(`verify: FAIL — npm registry answered HTTP ${response.status} for material@${version}`);
    process.exit(1);
  }
  const meta = await response.json() as { dist?: { integrity?: string } };
  const npmIntegrity = meta.dist?.integrity;
  if (!npmIntegrity || !INTEGRITY_RE.test(npmIntegrity)) {
    console.error(`verify: FAIL — missing dist.integrity on npm for material@${version}`);
    process.exit(1);
  }

  const branch = branchOverride ?? `chore/material-${version}`;
  const repoDir = resolve(process.env.MD3_REPO_DIR ?? scriptRoot);
  // Fail closed: require a fresh fetch of the exact remote branch ref, never a cached local/tracking ref.
  runCapture(['git', '-C', repoDir, 'fetch', '--no-tags', 'origin', `refs/heads/${branch}`], repoDir);
  const fetchedHead = runCapture(['git', '-C', repoDir, 'rev-parse', 'FETCH_HEAD'], repoDir).stdout.trim();
  const verifiedHead = resolveVerifiedHead(fetchedHead, expectedHead);

  const lockText = runCapture(['git', '-C', repoDir, 'show', `${verifiedHead}:bun.lock`], repoDir).stdout;
  const result = verifyIntegrityMatch(lockText, version, npmIntegrity);
  if (result.ok) {
    console.log(`verify: OK — ${result.reason} at ${verifiedHead.slice(0, 8)}`);
    process.exit(0);
  }
  console.error(`verify: FAIL — ${result.reason} at ${verifiedHead.slice(0, 8)}`);
  process.exit(1);
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.verifyVersion) {
    await verifyCommand(args.verifyVersion, args.branch, args.verifyHead);
    return;
  }

  const rawAgent = args.agent ?? process.env.MD3_AGENT_SIGNATURE ?? process.env.AGENT_SIGNATURE;
  const agent = !args.noPush ? validateAgentSignature(rawAgent) : (rawAgent ? validateAgentSignature(rawAgent) : undefined);

  const unpackRoot = resolve(process.env.MD3_MATERIAL_NPM_DIR ?? join(homedir(), 'Code/floor/worktrees/material-npm'));
  const worktreesRoot = resolve(process.env.MD3_WORKTREES_DIR ?? join(homedir(), 'Code/floor/worktrees'));
  const repoDir = resolve(process.env.MD3_REPO_DIR ?? scriptRoot);

  // 1. Snapshot once, validate members & manifest, stage privately, and promote.
  const fetched = await fetchAndStageTarball(args.tarball!, unpackRoot);
  try {
    console.log(`material:rc: material@${fetched.version}`);
    console.log(`artifact:    ${fetched.artifactName}`);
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

    // Update package.json and bun.lock in registry form with the tarball's integrity.
    const pkgPath = resolve(worktreeDir, 'package.json');
    const pkgText = readFileSync(pkgPath, 'utf8');
    const nextPkgText = pkgText.replace(/^(\s*"material":\s*)"[^"]+"(,?)$/m, `$1"${fetched.version}"$2`);
    if (nextPkgText === pkgText && !pkgText.includes(`"material": "${fetched.version}"`)) {
      throw new Error('package.json: could not update dependencies.material');
    }
    writeFileSync(pkgPath, nextPkgText);

    const lockPath = resolve(worktreeDir, 'bun.lock');
    const nextLock = updateBunLockMaterial(readFileSync(lockPath, 'utf8'), fetched.version, fetched.integrity, fetched.peerMeta);
    writeFileSync(lockPath, nextLock);

    // Install the candidate's full dependency graph with a temporary file locator for material only.
    installWithFileLocator(worktreeDir, fetched.snapshotPath, fetched.version);

    // Reuse bump-material.ts for sizes:sync, sizes, heap-budgets:sync and the theme generator fixture.
    const { commit } = await syncMaterialData(worktreeDir, { version: fetched.version, commit: args.commit });

    const commitLines = [
      `chore(deps): material ${fetched.version}`,
      '',
      `Prepared from the release candidate tarball (${fetched.artifactName}).`,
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
      `- Artifact: \`${fetched.artifactName}\``,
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
        snapshotPath: fetched.snapshotPath,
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
