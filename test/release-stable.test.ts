import { afterEach, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { ownRelease, releaseBuildOf, releaseVersion, setProductionBuild } from '../src/server/releases';

// The stable release is the one md3.io production is built with, not npm's latest (the owner, 2026-12-24, OD-20261224-02).
const installed = (JSON.parse(readFileSync(new URL('../node_modules/material/package.json', import.meta.url), 'utf8')) as { version: string }).version;
const preview = process.env.MD3_PREVIEW;
afterEach(() => {
  setProductionBuild(undefined);
  if (preview === undefined) delete process.env.MD3_PREVIEW; else process.env.MD3_PREVIEW = preview;
});

describe('Stable names the release md3.io production is built with', () => {
  test('production names its own install, whatever npm or another site says', () => {
    delete process.env.MD3_PREVIEW;
    setProductionBuild('99.0.1');
    expect(ownRelease()).toBe(installed);
    expect(releaseVersion('latest')).toBe(installed);
  });

  test('the preview site names the release it read from production, not its own build', () => {
    process.env.MD3_PREVIEW = '1';
    expect(ownRelease()).toBeUndefined();
    setProductionBuild('3.22.1');
    expect(releaseVersion('latest')).toBe('3.22.1');
  });

  test('reads the release from a production page marker, and only a release', () => {
    expect(releaseBuildOf('<head><meta name="md3-release" content="material 3.22.1"></head>')).toBe('3.22.1');
    expect(releaseBuildOf('<head></head>')).toBeUndefined();
    expect(releaseBuildOf('<meta name="md3-release" content="material 3.24.0+e37552fb">')).toBeUndefined();
    expect(releaseBuildOf('<meta name="md3-release" content="material <script>">')).toBeUndefined();
    setProductionBuild('not a version');
    process.env.MD3_PREVIEW = '1';
    expect(releaseVersion('latest')).not.toBe('not a version');
  });
});
