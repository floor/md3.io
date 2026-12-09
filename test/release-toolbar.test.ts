import { describe, expect, test } from 'bun:test';
import { createRequestHandler, handleRequest } from '../server';
import { stableSwitchUrl } from '../src/shared/release-site';
import type { PreviewMetadata } from '../src/server/next-preview';
import { releaseVersion } from '../src/server/releases';

const releaseLabel = (id: 'latest' | 'next', word: string) => {
  const version = releaseVersion(id);
  return version ? `${word} ${version}` : word;
};

const metadata: PreviewMetadata = { version: '3.18.0-next.9', published: '2026-12-06T09:00:00.000Z', gitHead: 'a'.repeat(40), sha: '123abcd' };
const preview = createRequestHandler(metadata);
const request = (path: string) => new Request(`http://localhost${path}`);

describe('stable switch target', () => {
  test('keeps the path, query and fragment', () => {
    expect(stableSwitchUrl('https://next.md3.io/components/button/?framework=react#code')).toBe('https://md3.io/components/button/?framework=react#code');
    expect(stableSwitchUrl('http://127.0.0.1:4301/get-started/?x=1#install')).toBe('http://127.0.0.1:4300/get-started/?x=1#install');
    expect(stableSwitchUrl('http://localhost:4301/components/button/#code')).toBe('http://localhost:4300/components/button/#code');
  });
  test('a component Specs tab opens that component\'s Overview', () => {
    expect(stableSwitchUrl('https://next.md3.io/components/button/specs/?framework=react#density')).toBe('https://md3.io/components/button/?framework=react#density');
    expect(stableSwitchUrl('http://localhost:4301/components/button/specs/?framework=react#density')).toBe('http://localhost:4300/components/button/?framework=react#density');
    expect(stableSwitchUrl('https://next.md3.io/components/button/develop/')).toBe('https://md3.io/components/button/develop/');
  });
});

const buttonTag = (body: string, id: string) => {
  const idAt = body.indexOf(`id="${id}"`);
  expect(idAt).toBeGreaterThan(-1);
  const start = body.lastIndexOf('<m-icon-button', idAt);
  return body.slice(start, body.indexOf('>', idAt));
};

describe('preview toolbar', () => {
  test('shows on a preview page and on the stable site', async () => {
    const previewBody = await (await preview(request('/components/button/'))).text();
    const stableBody = await (await handleRequest(request('/components/button/'))).text();
    expect(previewBody).toContain('id="release-toolbar"');
    expect(previewBody).toContain('variant="floating"');
    expect(previewBody).toContain(`aria-label="${releaseLabel('latest', 'Stable')}"`);
    expect(previewBody).toContain(`aria-label="${releaseLabel('next', 'Preview')}"`);
    expect(previewBody).toContain('for="release-toolbar-stable"');
    expect(previewBody).toContain('for="release-toolbar-preview"');
    expect(previewBody).toContain('position="top"');
    expect(previewBody).toContain('data-href="http://localhost:4300/components/button/"');
    expect(previewBody).toContain('data-href="http://localhost:4301/components/button/"');
    expect(buttonTag(previewBody, 'release-toolbar-preview')).toContain('selected=""');
    expect(buttonTag(previewBody, 'release-toolbar-stable')).not.toContain('selected=""');
    expect(buttonTag(stableBody, 'release-toolbar-stable')).toContain('selected=""');
    expect(buttonTag(stableBody, 'release-toolbar-preview')).not.toContain('selected=""');
    const header = previewBody.slice(previewBody.indexOf('class="header"'), previewBody.indexOf('id="site-primary-bar"'));
    expect(header).not.toContain('data-preview-label');
    expect(previewBody).not.toContain('data-preview-label');
    expect(previewBody).not.toContain("getElementById('release-toolbar')");
    expect(stableBody).toContain('id="release-toolbar"');
    expect(stableBody).not.toContain('data-preview-label');
  });
  test('the rendered Specs switch targets Overview and keeps the query', async () => {
    const body = await (await preview(request('/components/button/specs/?framework=react'))).text();
    expect(body).toContain('data-href="http://localhost:4300/components/button/?framework=react"');
    expect(body).not.toContain('data-href="http://localhost:4300/components/button/specs/');
    expect(body).toContain('data-href="http://localhost:4301/components/button/specs/?framework=react"');
  });
});
