// The release switch: a floating toolbar on both sites, with the current one selected.
// Rendered in the page so the first frame already has it.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderElement } from 'material/ssr';
import { releaseSiteUrl, stableSwitchUrl } from '../shared/release-site';
import { releaseVersion } from './releases';
import { root } from './content';
import { HEADER_SCOPE, renderStyles } from './playground-panel';

const icon = (name: string) => readFileSync(resolve(root, 'icons', `${name}.svg`), 'utf8').trim();
const label = (id: 'latest' | 'next', word: string) => {
  const version = releaseVersion(id);
  return version ? `${word} ${version}` : word;
};

const behavior = `(() => {
  const releaseSiteUrl = ${releaseSiteUrl.toString().replaceAll(': string', '')};
  const stableSwitchUrl = ${stableSwitchUrl.toString().replaceAll(': string', '')};
  document.getElementById('release-toolbar')?.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest('[data-release]') : null;
    if (!button) return;
    if (button.hasAttribute('data-current')) { event.stopPropagation(); return; }
    const release = button.getAttribute('data-release');
    if (release !== 'latest' && release !== 'next') return;
    location.assign(release === 'latest' ? stableSwitchUrl(location.href) : releaseSiteUrl(release, location.href));
  }, true);
})();`;

/** The floating toolbar for one page. `release` is the site serving it. `current` is the request URL. */
export function previewToolbar(current: string, release: 'latest' | 'next'): string {
  const stableLabel = label('latest', 'Stable');
  const previewLabel = label('next', 'Preview');
  // renderElement refuses light-DOM children that already hold a shadow root, so the
  // buttons go in after the toolbar itself is drawn.
  const actions = renderElement('m-icon-button', {
    id: 'release-toolbar-stable',
    variant: 'standard',
    toggle: true,
    ...(release === 'latest' ? { selected: true, 'data-current': true } : {}),
    'aria-label': stableLabel,
    'data-release': 'latest',
    'data-href': stableSwitchUrl(current),
    icon: icon('verified'),
    'selected-icon': icon('verified-fill'),
  }, '', renderStyles)
    + renderElement('m-icon-button', {
      id: 'release-toolbar-preview',
      variant: 'standard',
      toggle: true,
      ...(release === 'next' ? { selected: true, 'data-current': true } : {}),
      'aria-label': previewLabel,
      'data-release': 'next',
      'data-href': releaseSiteUrl('next', current),
      icon: icon('science'),
      'selected-icon': icon('science-fill'),
    }, '', renderStyles);
  const bar = renderElement('m-toolbar', {
    id: 'release-toolbar',
    variant: 'floating',
    'aria-label': 'Release site',
  }, 'TOOLBAR_ACTIONS', renderStyles).replace('TOOLBAR_ACTIONS', () => actions);
  const tips = renderElement('m-tooltip', { for: 'release-toolbar-stable', text: stableLabel, position: 'top' }, '', renderStyles)
    + renderElement('m-tooltip', { for: 'release-toolbar-preview', text: previewLabel, position: 'top' }, '', renderStyles);
  return `<div class="release-toolbar ${HEADER_SCOPE}">${bar}${tips}<script>${behavior}</script></div>`;
}
