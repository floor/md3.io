import { execFileSync } from 'node:child_process';
import {
  closeSync, constants, fstatSync, lstatSync, mkdtempSync, openSync, readSync, realpathSync,
  renameSync, rmdirSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export const materialNextClone = '/home/floor/material-next';
export const materialNextState = '/home/floor/.md3io-next-material';
// material-addons has a next branch as material does (the owner, 2026-12-20: "merge the current work in material-addons
// next (the same way we do for the material library now)"): the preview follows it. The clone keeps its directory.
export const addonsClone = '/home/floor/material-addons-main';
const addonsRef = 'refs/remotes/origin/next';
const addonsOrigins = /^(https:\/\/github\.com\/floor\/material-addons|git@github\.com:floor\/material-addons)(\.git)?$/;
const nextRef = 'refs/remotes/origin/next';
const materialOrigins = /^(https:\/\/github\.com\/floor\/material|git@github\.com:floor\/material)(\.git)?$/;

export function materialSha(value: unknown): string {
  if (typeof value !== 'string' || value.length !== 40 || !/^[0-9a-f]{40}$/.test(value)) {
    throw new Error('Expected a full lowercase material commit SHA.');
  }
  return value;
}

export function previewGit(directory: string, ...args: string[]): string {
  return execFileSync('git', ['-C', directory, '-c', 'core.hooksPath=/dev/null', ...args], {
    encoding: 'utf8',
    env: { ...process.env, GIT_NO_REPLACE_OBJECTS: '1', GIT_TERMINAL_PROMPT: '0' },
  }).trim();
}

export function requireClone(directory: string, origin: RegExp): void {
  if (directory !== realpathSync(directory) || !lstatSync(join(directory, '.git')).isDirectory()
    || previewGit(directory, 'rev-parse', '--show-toplevel') !== directory
    || !origin.test(previewGit(directory, 'remote', 'get-url', 'origin'))) {
    throw new Error('Expected the dedicated clone with the approved origin.');
  }
}

export function isAncestor(directory: string, ancestor: string, revision: string): boolean {
  try {
    previewGit(directory, 'merge-base', '--is-ancestor', ancestor, revision);
    return true;
  } catch (error) {
    if ((error as { status?: number }).status === 1) return false;
    throw error;
  }
}

export function requireOnMaterialNext(directory: string, input: unknown): string {
  return requireOnRef(directory, input, nextRef, 'material next');
}

function requireOnRef(directory: string, input: unknown, ref: string, label: string): string {
  const sha = materialSha(input);
  if (previewGit(directory, 'cat-file', '-t', sha) !== 'commit' || !isAncestor(directory, sha, ref)) {
    throw new Error(`The requested commit is outside ${label}.`);
  }
  return sha;
}

export function requireOnAddonsNext(directory: string, input: unknown): string {
  return requireOnRef(directory, input, addonsRef, 'material-addons next');
}

export function fetchAddonsNext(directory: string, input: unknown): string {
  const sha = materialSha(input);
  requireClone(directory, addonsOrigins);
  previewGit(directory, 'fetch', '--no-tags', '--no-recurse-submodules', 'origin', `+refs/heads/next:${addonsRef}`);
  return requireOnAddonsNext(directory, sha);
}

export function fetchMaterialNext(directory: string, input: unknown): string {
  const sha = materialSha(input);
  requireClone(directory, materialOrigins);
  previewGit(directory, 'fetch', '--no-tags', '--no-recurse-submodules', 'origin', `+refs/heads/next:${nextRef}`);
  return requireOnMaterialNext(directory, sha);
}

function requireStateParent(file: string): void {
  if (dirname(file) !== realpathSync(dirname(file))) throw new Error('Material state parent must be a real directory.');
}

export function readPreviewState(file: string, limit: number): { contents: string; mtimeNs: bigint } | undefined {
  requireStateParent(file);
  let descriptor: number;
  try {
    descriptor = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
  try {
    const stat = fstatSync(descriptor, { bigint: true });
    if (!stat.isFile() || stat.nlink !== 1n || stat.size > BigInt(limit)) throw new Error('Invalid material state file.');
    const bytes = Buffer.alloc(limit + 1);
    const length = readSync(descriptor, bytes, 0, bytes.length, null);
    if (BigInt(length) !== stat.size) throw new Error('Invalid material state file.');
    return { contents: bytes.subarray(0, length).toString('utf8'), mtimeNs: stat.mtimeNs };
  } finally {
    closeSync(descriptor);
  }
}

export function readMaterialRecord(file: string): { sha: string; mtimeNs: bigint } | undefined {
  const record = readPreviewState(file, 41);
  if (!record) return undefined;
  if (!record.contents.endsWith('\n')) throw new Error('Invalid material state file.');
  return { sha: materialSha(record.contents.slice(0, -1)), mtimeNs: record.mtimeNs };
}

export function readMaterialState(file: string): string | undefined {
  return readMaterialRecord(file)?.sha;
}

export function replacePreviewState(file: string, contents: string, checkExisting: (file: string) => unknown): void {
  checkExisting(file);
  const temporary = mkdtempSync(resolve(dirname(file), '.md3io-next-material.'));
  const pending = join(temporary, 'state');
  try {
    writeFileSync(pending, contents, { flag: 'wx', mode: 0o600 });
    checkExisting(file);
    renameSync(pending, file);
  } finally {
    try { unlinkSync(pending); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
    rmdirSync(temporary);
  }
}

export function writeMaterialState(file: string, input: unknown): void {
  replacePreviewState(file, `${materialSha(input)}\n`, readMaterialState);
}

export function refreshMaterialRecord(
  file: string, clone: string, input: string, dryRun: boolean,
  verify: (directory: string, sha: string) => string = fetchMaterialNext,
) {
  const sha = materialSha(input);
  const existing = readMaterialRecord(file);
  if (existing?.sha === sha) return existing;
  if (dryRun) return { sha, mtimeNs: undefined };
  const verified = verify(clone, sha);
  writeMaterialState(file, verified);
  return readMaterialRecord(file);
}
