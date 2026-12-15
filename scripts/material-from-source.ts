import { execFileSync } from 'node:child_process';
import {
  lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmdirSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { basename, isAbsolute, join, resolve } from 'node:path';
import { fetchMaterialNext, materialNextClone, materialSha, previewGit } from './material-next-ref';
import { semver, sourcePreviewVersion } from '../src/server/preview-version';

const digestPattern = /^sha512-[A-Za-z0-9+/]{86}==$/;
const managedNpm = '/home/admin/.local/share/fnm/node-versions/v18.17.1/installation/lib/node_modules/npm/bin/npm-cli.js';
const manifestOf = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as {
  name?: string; version?: string; md3PreviewCommit?: string; dependencies?: { material?: string };
};

function regularFile(file: string): void {
  if (!lstatSync(file).isFile() || realpathSync(file) !== file) throw new Error('Expected a regular material tarball or manifest.');
}

function sha512(file: string): string {
  regularFile(file);
  return `sha512-${new Bun.CryptoHasher('sha512').update(readFileSync(file)).digest('base64')}`;
}

export function requireSourceLock(lockText: string, manifest: string, artifact: string, integrity: string): void {
  const lock = Bun.JSONC.parse(lockText) as {
    workspaces?: { '': { dependencies?: { material?: string } } };
    packages?: { material?: unknown };
  } | null;
  const entry = lock?.packages?.material;
  if (JSON.parse(manifest).dependencies?.material !== artifact || lock?.workspaces?.['']?.dependencies?.material !== artifact
    || !Array.isArray(entry) || entry.length !== 3 || entry[0] !== `material@${artifact}`
    || !digestPattern.test(integrity) || entry[2] !== integrity) {
    throw new Error('The material lock and manifest do not match the verified source tarball.');
  }
}

function cachedTarball(directory: string, sha: string): { tarball: string; integrity: string } {
  const tarball = join(directory, `material-${sha}.tgz`);
  const checksum = join(directory, 'integrity');
  regularFile(checksum);
  const integrity = readFileSync(checksum, 'utf8').trim();
  if (!digestPattern.test(integrity) || sha512(tarball) !== integrity) throw new Error('Cached material tarball integrity mismatch.');
  return { tarball, integrity };
}

function cacheExists(directory: string): boolean {
  try {
    if (!lstatSync(directory).isDirectory() || realpathSync(directory) !== directory) throw new Error('Expected a regular source cache directory.');
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}

function buildTarball(input: string, outDirectory: string, clone: string) {
  const sha = materialSha(input);
  const out = resolve(outDirectory);
  mkdirSync(out, { recursive: true, mode: 0o700 });
  if (!cacheExists(out) || /[\t\n\r]/.test(out)) throw new Error('Invalid source cache path.');
  const cached = join(out, sha);
  if (cacheExists(cached)) return cachedTarball(cached, sha);
  fetchMaterialNext(clone, sha);
  const temporary = mkdtempSync(join(out, '.build-'));
  const checkout = join(temporary, 'src');
  const artifact = join(temporary, 'artifact');
  const filename = `material-${sha}.tgz`;
  let added = false;
  let packed = '';
  try {
    mkdirSync(artifact);
    previewGit(clone, 'worktree', 'add', '--detach', checkout, sha);
    added = true;
    const manifestFile = join(checkout, 'package.json');
    regularFile(manifestFile);
    const manifest = manifestOf(manifestFile);
    if (manifest.name !== 'material' || !manifest.version || !semver.test(manifest.version)) {
      throw new Error('The material checkout has an invalid package manifest.');
    }
    const env = {
      PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR,
      CI: '1', GIT_NO_REPLACE_OBJECTS: '1', GIT_TERMINAL_PROMPT: '0',
    };
    const options = { cwd: checkout, env, stdio: ['ignore', 2, 2] as ['ignore', number, number] };
    execFileSync(process.execPath, ['install', '--frozen-lockfile'], options);
    execFileSync(process.execPath, ['run', 'build'], options);
    // Keep the npm version, and add the verified source identity to the packed manifest.
    writeFileSync(manifestFile, JSON.stringify({ ...manifest, md3PreviewCommit: sha }, null, 2) + '\n');
    const npm = Bun.which('npm');
    const pack = ['pack', '--ignore-scripts', '--pack-destination', artifact];
    packed = join(artifact, `material-${manifest.version}.tgz`);
    execFileSync(npm ?? process.execPath, npm ? pack : ['--bun', managedNpm, ...pack], options);
    const integrity = sha512(packed);
    renameSync(packed, join(artifact, filename));
    writeFileSync(join(artifact, 'integrity'), `${integrity}\n`, { flag: 'wx' });
    try { renameSync(artifact, cached); }
    catch (error) {
      // Another build can publish its complete directory first.
      if (!cacheExists(cached) || !['EEXIST', 'ENOTEMPTY'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
    }
    return cachedTarball(cached, sha);
  } finally {
    if (added) previewGit(clone, 'worktree', 'remove', '--force', checkout);
    if (cacheExists(artifact)) {
      for (const file of [packed, join(artifact, filename), join(artifact, 'integrity')]) {
        if (!file) continue;
        try { unlinkSync(file); }
        catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
      }
      rmdirSync(artifact);
    }
    rmdirSync(temporary);
  }
}

function installTarball(sha: string, artifact: string, integrity: string, checkout: string): string {
  if (!isAbsolute(artifact) || basename(artifact) !== `material-${materialSha(sha)}.tgz`
    || !digestPattern.test(integrity) || sha512(artifact) !== integrity) throw new Error('Invalid source tarball or integrity.');
  // The cache path survives the candidate worktree and keeps the promoted lock usable.
  execFileSync(process.execPath, ['add', '--ignore-scripts', artifact], { cwd: checkout, stdio: ['ignore', 2, 2] });
  requireSourceLock(readFileSync(join(checkout, 'bun.lock'), 'utf8'), readFileSync(join(checkout, 'package.json'), 'utf8'), artifact, integrity);
  const pkg = manifestOf(join(checkout, 'node_modules/material/package.json'));
  if (sha512(artifact) !== integrity || pkg.name !== 'material' || pkg.md3PreviewCommit !== sha || !pkg.version || !semver.test(pkg.version)) {
    throw new Error('Installed material identity does not match the verified source package.');
  }
  return pkg.version;
}

if (import.meta.main) {
  try {
    const [mode, sha, ...args] = process.argv.slice(2);
    if (mode === 'build' && sha && (args.length === 1 || args.length === 2)) {
      const result = buildTarball(sha, args[0]!, args[1] ?? materialNextClone);
      console.log(`${result.tarball}\t${result.integrity}`);
    } else if (mode === 'install' && sha && args.length === 3) {
      console.log(sourcePreviewVersion(installTarball(sha, args[0]!, args[1]!, args[2]!), sha));
    } else {
      throw new Error('Expected build <sha> <cache> [clone] or install <sha> <tarball> <sha512> <checkout>.');
    }
  } catch (error) {
    console.error(`Material source build refused: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
