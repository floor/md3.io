import { afterEach, describe, expect, test } from 'bun:test';
import { previewBuildOf, releaseVersion, setPreviewBuild } from '../src/server/releases';
import { previewMarker } from '../src/server/next-preview';

afterEach(() => setPreviewBuild(undefined));

describe('the Preview label names the build next.md3.io runs', () => {
  test('reads the build from a preview page marker', () => {
    const page = `<html><head><title>material</title>${previewMarker({ version: '3.20.0+f9673ebe', sha: 'e0eff73c' } as Parameters<typeof previewMarker>[0])}</head><body></body></html>`;
    expect(previewBuildOf(page)).toBe('3.20.0+f9673ebe');
  });

  test('ignores a page without a marker, or a marker that is not a version', () => {
    expect(previewBuildOf('<html><head></head></html>')).toBeUndefined();
    expect(previewBuildOf('<meta name="md3-preview" content="material <script>; next 1">')).toBeUndefined();
  });

  test('the known build wins over npm\'s next tag; Stable is untouched', () => {
    const stable = releaseVersion('latest');
    setPreviewBuild('3.20.0+f9673ebe');
    expect(releaseVersion('next')).toBe('3.20.0+f9673ebe');
    expect(releaseVersion('latest')).toBe(stable);
    setPreviewBuild('not a version');
    expect(releaseVersion('next')).not.toBe('not a version');
  });
});
