import { afterEach, describe, expect, test } from 'bun:test';
import { previewBuildOf, previewNumber, releaseVersion, setPreviewBuild } from '../src/server/releases';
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
    setPreviewBuild('99.20.0+f9673ebe');
    expect(releaseVersion('next')).toBe('99.20.0+f9673ebe');
    expect(releaseVersion('latest')).toBe(stable);
    setPreviewBuild('not a version');
    expect(releaseVersion('next')).not.toBe('not a version');
  });

  test('is never behind Stable: a build of its minor, or an older one, is named by the next minor', () => {
    expect(previewNumber('3.21.0+887ff441', '3.21.1')).toBe('3.22.0+887ff441');
    expect(previewNumber('3.21.1+887ff441', '3.21.1')).toBe('3.22.0+887ff441');
    expect(previewNumber('3.21.2+887ff441', '3.21.1')).toBe('3.22.0+887ff441');
    expect(previewNumber('3.9.0+887ff441', '3.21.1')).toBe('3.22.0+887ff441');
    expect(previewNumber('3.99.0+887ff441', '4.0.0')).toBe('4.1.0+887ff441');
  });

  test('keeps the number of a build already ahead of Stable, and of one with no Stable to compare', () => {
    expect(previewNumber('3.22.0+9fe6802d', '3.21.1')).toBe('3.22.0+9fe6802d');
    expect(previewNumber('4.0.0+9fe6802d', '3.99.3')).toBe('4.0.0+9fe6802d');
    expect(previewNumber('3.22.0+9fe6802d', undefined)).toBe('3.22.0+9fe6802d');
    expect(previewNumber(undefined, '3.21.1')).toBeUndefined();
  });

  test('an npm release shows its own number, or none unless it is ahead of Stable', () => {
    expect(previewNumber('3.22.0-next.2', '3.21.1')).toBe('3.22.0-next.2');
    expect(previewNumber('3.21.0-next.2', '3.21.1')).toBeUndefined();
    expect(previewNumber('3.21.1', '3.21.1')).toBeUndefined();
    // A patch next.md3.io runs before production does is ahead of Stable: it keeps its number.
    expect(previewNumber('3.21.2', '3.21.1')).toBe('3.21.2');
    expect(previewNumber('3.21.1-next.4', '3.21.1')).toBeUndefined();
  });

  test('the switch shows it: the preview beside the stable release that has just passed it', () => {
    const [major, minor] = releaseVersion('latest')!.split('.');
    setPreviewBuild(`${major}.${minor}.0+887ff441`);
    expect(releaseVersion('next')).toBe(`${major}.${Number(minor) + 1}.0+887ff441`);
  });
});
