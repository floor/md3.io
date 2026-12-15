import { expect, test } from 'bun:test';
import { requireSourceLock } from '../scripts/material-from-source';

const sha = 'a'.repeat(40);
const tarball = `/cache/${sha}/material-${sha}.tgz`;
const integrity = `sha512-${'A'.repeat(86)}==`;
const manifest = JSON.stringify({ dependencies: { material: tarball } });
function lock(artifact = tarball, digest = integrity) {
  return JSON.stringify({
    workspaces: { '': { dependencies: { material: artifact } } },
    packages: { material: [`material@${artifact}`, {}, digest] },
  });
}

test('the source lock binds the workspace, package locator and SHA-512 to the same tarball', () => {
  expect(() => requireSourceLock(lock(), manifest, tarball, integrity)).not.toThrow();
  for (const wrongLock of [lock('/other/material.tgz'), lock(tarball, 'sha512-other'), '{}']) {
    expect(() => requireSourceLock(wrongLock, manifest, tarball, integrity)).toThrow('do not match');
  }
  expect(() => requireSourceLock(lock(), '{}', tarball, integrity)).toThrow('do not match');
  expect(() => requireSourceLock(lock(tarball, 'not-a-digest'), manifest, tarball, 'not-a-digest')).toThrow('do not match');
});
