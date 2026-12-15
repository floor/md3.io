import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { materialSha, readMaterialState, requireOnMaterialNext, writeMaterialState } from '../scripts/material-next-ref';

const sha = 'a'.repeat(40);
const scratch = () => realpathSync(mkdtempSync(join(tmpdir(), 'material-next-dispatch-')));

test('a dispatch SHA must be a full lowercase commit name', () => {
  expect(materialSha(sha)).toBe(sha);
  for (const bad of [undefined, [], '--help', sha.toUpperCase(), sha.slice(1), sha + '\n']) {
    expect(() => materialSha(bad)).toThrow('full lowercase');
  }
});

test('accepts a commit on material next and refuses an unrelated commit', () => {
  const root = scratch();
  const git = (...args: string[]) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
  const commit = (subject: string) => git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    'commit', '--quiet', '--allow-empty', '-m', subject);
  git('init', '--quiet');
  commit('next');
  const onNext = git('rev-parse', 'HEAD');
  git('update-ref', 'refs/remotes/origin/next', onNext);
  commit('not on next');
  expect(requireOnMaterialNext(root, onNext)).toBe(onNext);
  expect(() => requireOnMaterialNext(root, git('rev-parse', 'HEAD'))).toThrow('outside material next');
});

test('material state is an atomic regular file and a symlink is refused', () => {
  const directory = scratch();
  const state = join(directory, 'state');
  const target = join(directory, 'target');
  expect(readMaterialState(state)).toBeUndefined();
  writeMaterialState(state, sha);
  writeMaterialState(state, 'b'.repeat(40));
  expect(readMaterialState(state)).toBe('b'.repeat(40));
  writeFileSync(target, `${sha}\n`);
  const alias = join(directory, 'alias');
  symlinkSync(target, alias);
  expect(() => readMaterialState(alias)).toThrow();
  expect(() => writeMaterialState(alias, 'b'.repeat(40))).toThrow();
  expect(readFileSync(target, 'utf8')).toBe(`${sha}\n`);
  writeFileSync(state, sha);
  expect(() => readMaterialState(state)).toThrow('Invalid material state');
});

test('the workflow is main-only, runner-gated, with fixed commands and a read-only token', () => {
  const from = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
  const workflow = Bun.YAML.parse(from('../.github/workflows/material-next.yml')) as Record<string, unknown>;
  expect(workflow.on).toEqual({
    repository_dispatch: { types: ['material-next-pushed'] },
    workflow_dispatch: { inputs: { commit: { description: 'Full commit SHA from material next', required: true, type: 'string' } } },
  });
  expect(workflow.permissions).toEqual({ contents: 'read' });
  expect(workflow.concurrency).toEqual({ group: 'md3io-material-next', 'cancel-in-progress': false });
  expect(workflow.jobs).toEqual({
    preview: {
      if: "github.repository == 'floor/md3.io' && github.ref == 'refs/heads/main' && vars.MD3IO_RELEASE_RUNNER == 'ready'",
      'runs-on': ['self-hosted', 'md3io-release'],
      'timeout-minutes': 30,
      steps: [
        { name: 'Check out the trusted preview tools', uses: expect.stringMatching(/^actions\/checkout@[0-9a-f]{40}$/),
          with: { 'persist-credentials': false } },
        { name: 'Verify the revision and update the preview', env: { MATERIAL_NEXT_SHA: expect.stringContaining('github.event.client_payload.commit') },
          run: 'bun scripts/material-next-dispatch.ts' },
      ],
    },
  });
});
