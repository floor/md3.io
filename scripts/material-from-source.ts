import { execFileSync } from 'node:child_process';
import {
  cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, rmdirSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { basename, isAbsolute, join, resolve } from 'node:path';
import { addonsMainClone, fetchAddonsMain, fetchMaterialNext, materialNextClone, materialSha, previewGit } from './material-next-ref';
import { semver, sourcePreviewVersion } from '../src/server/preview-version';

const digestPattern = /^sha512-[A-Za-z0-9+/]{86}==$/;
const managedNpm = '/home/admin/.local/share/fnm/node-versions/v18.17.1/installation/lib/node_modules/npm/bin/npm-cli.js';
const manifestOf = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as {
  name?: string; version?: string; md3PreviewCommit?: string; md3PreviewMaterial?: string; dependencies?: Record<string, string>; devDependencies?: Record<string, string>;
};

type SourcePackage = 'material' | 'material-addons';

function regularFile(file: string): void {
  if (!lstatSync(file).isFile() || realpathSync(file) !== file) throw new Error('Expected a regular material tarball or manifest.');
}

function sha512(file: string): string {
  regularFile(file);
  return `sha512-${new Bun.CryptoHasher('sha512').update(readFileSync(file)).digest('base64')}`;
}

const parseSourceLock = (text: string) => Bun.JSONC.parse(text) as {
  workspaces?: { '': Pick<ReturnType<typeof manifestOf>, 'dependencies' | 'devDependencies'> };
  packages?: Record<string, unknown>;
} | null;

export function requireSourceLock(lockText: string, manifest: string, artifact: string, integrity: string, name: SourcePackage = 'material'): void {
  const lock = parseSourceLock(lockText);
  const entry = lock?.packages?.[name];
  const pkg = JSON.parse(manifest) as ReturnType<typeof manifestOf>;
  const workspace = lock?.workspaces?.[''];
  if ((pkg.dependencies?.[name] ?? pkg.devDependencies?.[name]) !== artifact
    || (workspace?.dependencies?.[name] ?? workspace?.devDependencies?.[name]) !== artifact
    || !Array.isArray(entry) || entry.length !== 3 || entry[0] !== `${name}@${artifact}`
    || !digestPattern.test(integrity) || entry[2] !== integrity) {
    throw new Error(`The ${name} lock and manifest do not match the verified source tarball.`);
  }
}

function cachedTarball(directory: string, filename: string): { tarball: string; integrity: string } {
  const tarball = join(directory, filename);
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

function installedMaterial(directory: string) {
  const file = join(directory, 'node_modules/material/package.json');
  regularFile(file);
  const pkg = manifestOf(file);
  if (pkg.name !== 'material' || !pkg.version || !semver.test(pkg.version)) {
    throw new Error('Expected the verified material installation before building add-ons.');
  }
  return { version: pkg.version, key: pkg.md3PreviewCommit ? materialSha(pkg.md3PreviewCommit) : pkg.version };
}

function buildTarball(input: string, outDirectory: string, clone: string, name: SourcePackage = 'material', materialCheckout?: string) {
  const sha = materialSha(input);
  const out = resolve(outDirectory);
  mkdirSync(out, { recursive: true, mode: 0o700 });
  if (!cacheExists(out) || /[\t\n\r]/.test(out)) throw new Error('Invalid source cache path.');
  const material = materialCheckout ? installedMaterial(materialCheckout) : undefined;
  const cached = join(out, material ? `${sha}-${material.key}` : sha);
  const filename = `${name}-${sha}.tgz`;
  if (cacheExists(cached)) return cachedTarball(cached, filename);
  if (name === 'material-addons') fetchAddonsMain(clone, sha);
  else fetchMaterialNext(clone, sha);
  const temporary = mkdtempSync(join(out, '.build-'));
  const checkout = join(temporary, 'src');
  const artifact = join(temporary, 'artifact');
  let added = false;
  let packed = '';
  try {
    mkdirSync(artifact);
    previewGit(clone, 'worktree', 'add', '--detach', checkout, sha);
    added = true;
    const manifestFile = join(checkout, 'package.json');
    regularFile(manifestFile);
    const manifest = manifestOf(manifestFile);
    if (manifest.name !== name || !manifest.version || !semver.test(manifest.version)) {
      throw new Error(`The ${name} checkout has an invalid package manifest.`);
    }
    const env = {
      PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR,
      CI: '1', GIT_NO_REPLACE_OBJECTS: '1', GIT_TERMINAL_PROMPT: '0',
    };
    const options = { cwd: checkout, env, stdio: ['ignore', 2, 2] as ['ignore', number, number] };
    execFileSync(process.execPath, ['install', '--frozen-lockfile'], options);
    if (materialCheckout) {
      // The upstream lock provides build tooling. Build against the exact material
      // already installed in the site without exposing that installation to writes.
      const dependency = join(checkout, 'node_modules/material');
      rmSync(dependency, { recursive: true, force: true });
      cpSync(join(materialCheckout, 'node_modules/material'), dependency, { recursive: true, dereference: true });
    }
    execFileSync(process.execPath, ['run', 'build'], options);
    // Keep the npm version, and add the verified source identity to the packed manifest.
    const builtManifest = manifestOf(manifestFile);
    if (builtManifest.name !== name || builtManifest.version !== manifest.version) {
      throw new Error(`The ${name} build changed the package identity.`);
    }
    writeFileSync(manifestFile, JSON.stringify({ ...builtManifest, md3PreviewCommit: sha,
      ...(material && { md3PreviewMaterial: material.key }) }, null, 2) + '\n');
    const npm = Bun.which('npm');
    const pack = ['pack', '--ignore-scripts', '--pack-destination', artifact];
    packed = join(artifact, `${name}-${manifest.version}.tgz`);
    execFileSync(npm ?? process.execPath, npm ? pack : ['--bun', managedNpm, ...pack], options);
    const integrity = sha512(packed);
    renameSync(packed, join(artifact, filename));
    writeFileSync(join(artifact, 'integrity'), `${integrity}\n`, { flag: 'wx' });
    try { renameSync(artifact, cached); }
    catch (error) {
      // Another build can publish its complete directory first.
      if (!cacheExists(cached) || !['EEXIST', 'ENOTEMPTY'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
    }
    return cachedTarball(cached, filename);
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

function installTarball(sha: string, artifact: string, integrity: string, checkout: string, name: SourcePackage = 'material'): string {
  if (!isAbsolute(artifact) || basename(artifact) !== `${name}-${materialSha(sha)}.tgz`
    || !digestPattern.test(integrity) || sha512(artifact) !== integrity) throw new Error('Invalid source tarball or integrity.');
  const material = name === 'material-addons' ? installedMaterial(checkout) : undefined;
  const manifestFile = join(checkout, 'package.json');
  const lockFile = join(checkout, 'bun.lock');
  const materialPin = material && manifestOf(manifestFile).dependencies?.material;
  const readLock = () => readFileSync(lockFile, 'utf8');
  const materialEntry = material && JSON.stringify(parseSourceLock(readLock())?.packages?.material);
  // The cache path survives the candidate worktree and keeps the promoted lock usable.
  execFileSync(process.execPath, ['add', '--ignore-scripts', artifact], { cwd: checkout, stdio: ['ignore', 2, 2] });
  requireSourceLock(readLock(), readFileSync(manifestFile, 'utf8'), artifact, integrity, name);
  const pkg = manifestOf(join(checkout, 'node_modules', name, 'package.json'));
  if (sha512(artifact) !== integrity || pkg.name !== name || pkg.md3PreviewCommit !== sha || !pkg.version || !semver.test(pkg.version)) {
    throw new Error(`Installed ${name} identity does not match the verified source package.`);
  }
  if (material) {
    const installed = installedMaterial(checkout);
    const peer = Bun.resolveSync('material', join(checkout, 'node_modules/material-addons'));
    const materialDirectory = join(checkout, 'node_modules/material');
    if (pkg.md3PreviewMaterial !== material.key || installed.key !== material.key || installed.version !== material.version
      || materialPin !== manifestOf(manifestFile).dependencies?.material
      || materialEntry !== JSON.stringify(parseSourceLock(readLock())?.packages?.material)
      || !realpathSync(peer).startsWith(`${materialDirectory}/`)) {
      throw new Error('Installing material-addons changed its material peer.');
    }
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
    } else if (mode === 'addons-build' && sha && (args.length === 2 || args.length === 3)) {
      const result = buildTarball(sha, args[0]!, args[2] ?? addonsMainClone, 'material-addons', resolve(args[1]!));
      console.log(`${result.tarball}\t${result.integrity}`);
    } else if (mode === 'addons-install' && sha && args.length === 3) {
      console.log(sourcePreviewVersion(installTarball(sha, args[0]!, args[1]!, args[2]!, 'material-addons'), sha));
    } else {
      throw new Error('Expected build <sha> <cache> [clone] or install <sha> <tarball> <sha512> <checkout> (prefix the mode with addons- for material-addons).');
    }
  } catch (error) {
    console.error(`Material source build refused: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
