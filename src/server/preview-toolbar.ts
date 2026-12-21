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

/** The floating toolbar for one page. `release` is the site serving it. `current` is the request URL.
 *  The click handler lives in the shell (`src/client/site/release-toolbar.ts`), so the first frame
 *  still holds the toolbar and the script is not copied into every page. */
export function previewToolbar(current: string, release: 'latest' | 'next'): string {
  const stableLabel = label('latest', 'Stable');
  const previewLabel = label('next', 'Preview');
  // renderElement refuses light-DOM children that already hold a shadow root, so the
  // buttons go in after the toolbar itself is drawn.
  const actions = renderElement('m-icon-button', {
    id: 'release-toolbar-stable',
    variant: 'standard',
    size: 'xs',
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
    size: 'xs',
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
  }, 'TOOLBAR_ACTIONS', renderStyles).replace('TOOLBAR_ACTIONS', () => actions)
    // An exception to the components rule (the owner, 2026-12-09): the same 6px inset on all four sides.
    .replace('shadowrootdelegatesfocus="">', () => 'shadowrootdelegatesfocus=""><style data-even>.mtrl-toolbar__bar{min-height:0!important;padding:6px!important;transition:none!important}</style>');
  const tips = renderElement('m-tooltip', { for: 'release-toolbar-stable', text: stableLabel, position: 'top' }, '', renderStyles)
    + renderElement('m-tooltip', { for: 'release-toolbar-preview', text: previewLabel, position: 'top' }, '', renderStyles);
  return `<div class="release-toolbar ${HEADER_SCOPE}">${bar}${tips}<script>(()=>{const css='.mtrl-toolbar__bar{min-height:0!important;padding:6px!important;transition:none!important}';for(const t of document.querySelectorAll('.hero__release m-toolbar,#release-toolbar')){const root=t.shadowRoot;if(!root||root.__even)continue;root.__even=true;const add=()=>{if(!root.querySelector('style[data-even]')){const s=document.createElement('style');s.setAttribute('data-even','');s.textContent=css;root.append(s);}};add();new MutationObserver(add).observe(root,{childList:true});}})();</script></div>`;
}
