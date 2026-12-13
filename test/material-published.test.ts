import { expect, test } from 'bun:test';
import { releaseFromEvent, requireRegistryLock } from '../scripts/material-published';

const integrity = `sha512-${'A'.repeat(86)}==`;

test('release dispatch confines stable and next to their matching branch and npm tag', () => {
  const client_payload = { version: '3.18.3', distTag: 'latest' as const, integrity };
  expect(releaseFromEvent('repository_dispatch', { action: 'material-published', client_payload })).toEqual({
    ...client_payload, branch: 'chore/material-3.18.3', base: 'main', site: 'stable',
  });
  const inputs = { version: '3.19.0-next.2', distTag: 'next' as const };
  expect(releaseFromEvent('workflow_dispatch', { inputs })).toEqual({
    ...inputs, integrity: undefined, branch: 'chore/material-3.19.0-next.2', base: 'next', site: 'next',
  });
  expect(() => releaseFromEvent('pull_request', { inputs })).toThrow();
  expect(() => releaseFromEvent('repository_dispatch', { action: 'other', client_payload })).toThrow();
  expect(() => releaseFromEvent('repository_dispatch', { action: 'material-published', client_payload: { ...client_payload, integrity: undefined } })).toThrow();
  expect(() => releaseFromEvent('workflow_dispatch', { inputs: { ...inputs, distTag: 'latest' } })).toThrow();
  expect(() => releaseFromEvent('workflow_dispatch', { inputs: { ...inputs, version: '3.19.0-next.02' } })).toThrow();
});

test('release requires the exact pinned registry version and integrity in both dependency records', () => {
  const manifest = '{"dependencies":{"material":"3.18.3"}}';
  const lock = `{
    "workspaces": {"": {"dependencies": {"material":"3.18.3",}}},
    "packages": {"material": ["material@3.18.3", "", {}, "${integrity}"],},
  }`;
  expect(() => requireRegistryLock(manifest, lock, '3.18.3', integrity)).not.toThrow();
  expect(() => requireRegistryLock(manifest, lock, '3.18.4', integrity)).toThrow();
  expect(() => requireRegistryLock(manifest.replace('3.18.3', '^3.18.3'), lock, '3.18.3', integrity)).toThrow();
  expect(() => requireRegistryLock(manifest, lock.replace('""', '"file:package.tgz"'), '3.18.3', integrity)).toThrow();
  expect(() => requireRegistryLock(manifest, lock, '3.18.3', integrity.replace('AAAA', 'BBBB'))).toThrow();
});
