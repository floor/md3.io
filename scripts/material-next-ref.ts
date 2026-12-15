import { execFileSync } from 'node:child_process';
import {
  closeSync, constants, fstatSync, lstatSync, mkdtempSync, openSync, readSync, realpathSync,
  renameSync, rmdirSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export const materialNextClone = '/home/floor/material-next';
export const materialNextState = '/home/floor/.md3io-next-material';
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
  const sha = materialSha(input);
  if (previewGit(directory, 'cat-file', '-t', sha) !== 'commit' || !isAncestor(directory, sha, nextRef)) {
    throw new Error('The requested commit is outside material next.');
  }
  return sha;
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

export function readMaterialState(file: string): string | undefined {
  requireStateParent(file);
  let descriptor: number;
  try {
    descriptor = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
  try {
    const stat = fstatSync(descriptor);
    if (!stat.isFile() || stat.nlink !== 1 || stat.size !== 41) throw new Error('Invalid material state file.');
    const bytes = Buffer.alloc(42);
    if (readSync(descriptor, bytes, 0, bytes.length, null) !== 41 || bytes[40] !== 10) {
      throw new Error('Invalid material state file.');
    }
    return materialSha(bytes.subarray(0, 40).toString('utf8'));
  } finally {
    closeSync(descriptor);
  }
}

export function writeMaterialState(file: string, input: unknown): void {
  const sha = materialSha(input);
  readMaterialState(file);
  const temporary = mkdtempSync(resolve(dirname(file), '.md3io-next-material.'));
  const pending = join(temporary, 'sha');
  try {
    writeFileSync(pending, `${sha}\n`, { flag: 'wx', mode: 0o600 });
    readMaterialState(file);
    renameSync(pending, file);
  } finally {
    try { unlinkSync(pending); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
    rmdirSync(temporary);
  }
}
