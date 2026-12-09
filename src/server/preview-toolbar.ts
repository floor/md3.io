// The preview site's floating toolbar: one action back to the same page on the
// stable site. Rendered in the page so the first frame already has it.
import { renderElement } from 'material/ssr';
import { releaseSiteUrl, stableSwitchUrl } from '../shared/release-site';
import { HEADER_SCOPE, renderStyles } from './playground-panel';

const behavior = `(() => {
  const releaseSiteUrl = ${releaseSiteUrl.toString().replaceAll(': string', '')};
  const stableSwitchUrl = ${stableSwitchUrl.toString().replaceAll(': string', '')};
  document.getElementById('release-toolbar-stable')?.addEventListener('click', () => location.assign(stableSwitchUrl(location.href)));
})();`;

/** The floating toolbar for one preview page. `current` is the request URL. */
export function previewToolbar(current: string): string {
  const href = stableSwitchUrl(current);
  // renderElement refuses light-DOM children that already hold a shadow root, so the
  // action goes in after the toolbar itself is drawn.
  const action = renderElement('m-button', {
    id: 'release-toolbar-stable',
    variant: 'tonal',
    'aria-label': 'Switch to the stable release',
    'data-href': href,
  }, 'Stable', renderStyles);
  const bar = renderElement('m-toolbar', {
    id: 'release-toolbar',
    variant: 'floating',
    'aria-label': 'Preview release',
  }, 'TOOLBAR_ACTION', renderStyles).replace('TOOLBAR_ACTION', () => action);
  return `<div class="release-toolbar ${HEADER_SCOPE}">${bar}<script>${behavior}</script></div>`;
}
