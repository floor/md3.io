import { renderElement } from 'material/ssr';
import { treeShaking } from './sizes';
import { components, componentSlugs } from '../shared/components';
import { docHref, frameworkCards, ownApiCards, escapeHTML, PACKAGE_MANAGERS, installSpecifier } from './content';
import { mtrlVersion } from './tokens';
import { renderStyles } from './playground-panel';
import { shapePath } from '../shared/shape-library';
import { WAVES_DEFAULTS, wavesMarkup, type WavesShape } from '../client/site/hero-waves';

export const GET_STARTED_HREF = '/get-started/';
const shaking = treeShaking(Object.fromEntries(componentSlugs.map(slug => [slug, components[slug].name])), []);
const card = (name: string, href: string, summary: string) => ({ name, href, summary });
const guideCard = ({ name, href }: { name: string; href: string }) => card(name, href, name === 'Factory' ? 'Imports, rendering and events with JavaScript factories.' : name === 'Web Components' ? 'Imports, rendering and events with custom elements.' : `Imports, rendering and events in ${name}.`);
// Install first, then Architecture (the owner, 2026-12-03).
export const getStartedSections = [
  { id: 'install', title: 'Install', shape: 'dunes', mark: 'pixelTriangle', icon: 'download', href: '#install',
    summary: 'Package managers and the first component.', text: 'Install material, import its styles, render a component.',
    cards: [card('Installation', '/get-started/installation/', 'The first import, stylesheet and component.'), card('Upgrading', docHref('upgrading'), 'What changes in each release, latest first.')] },
  { id: 'architecture', title: 'Architecture', shape: 'petals', mark: 'flower', icon: 'layers', href: '#architecture',
    summary: 'Composition, lifecycle and the component APIs.', text: 'One implementation behind the factories, the elements and the framework components.',
    // A whole app's frame first: the scaffold, in Core (the owner, 2026-12-22).
    cards: [card('Build an app', docHref('layout'), 'The scaffold: one frame for a whole app, its panes laid out by width.'), card('Architecture', docHref('architecture'), 'Composition, lifecycle and the component APIs.'), ...ownApiCards.map(guideCard)] },
  { id: 'frameworks', title: 'Frameworks', shape: 'rings', mark: 'clover4Leaf', icon: 'code', href: '#frameworks',
    summary: 'React, Vue, Svelte and Solid.', text: 'The components in React, Vue, Svelte and Solid.',
    cards: frameworkCards.map(guideCard) },
  { id: 'server-rendering', title: 'Server rendering', shape: 'ribbons', mark: 'burst', icon: 'cloud', href: '#server-rendering',
    summary: 'What the server sends, layout shift and each framework.', text: 'Render on the server, then hydrate in the browser.',
    cards: [card('Server rendering', docHref('server-rendering'), 'What the server sends, layout shift and each framework.')] },
  // Its topic goes to Styles (the owner, 2026-12-01).
  { id: 'make-it-yours', title: 'Make it yours', shape: 'pebbles', mark: 'cookie6Sided', icon: 'palette', href: '/styles/',
    summary: 'Built-in themes, generated schemes and contrast.', text: 'Choose your color roles, type and shapes.',
    cards: [card('Styles', '/styles/', 'Color roles, type, shapes and density as CSS custom properties.'), card('Custom properties', docHref('custom-properties'), 'Built-in themes, generated schemes and contrast.')] },
] as const;

const mark = (name: Parameters<typeof shapePath>[0]) => `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path d="${shapePath(name)}"/></svg>`;
const art = (shape: WavesShape, seed: string) => wavesMarkup({ ...WAVES_DEFAULTS, shape, seed: `get-started-${seed}`, waves: 5 });
const linkCard = (name: string, href: string, summary: string, icon: string, heading: 'h2' | 'h3' = 'h3') => renderElement('m-card', { variant: 'filled', class: 'doc-card start-card' }, `<div class="doc-card__body"><span class="start-card__badge" aria-hidden="true">${mark('cookie4Sided').replace('<svg ', '<svg class="start-card__shape" ')}<span class="start-card__icon">${icon}</span></span><${heading}><a href="${escapeHTML(href)}">${escapeHTML(name)}</a></${heading}><p>${escapeHTML(summary)}</p></div>`, renderStyles);
// Five even waves, as m3.material.io/get-started's separator (the owner's capture, 2026-12-03).
const separator = '<svg class="start-wave" viewBox="0 0 112 12" aria-hidden="true" focusable="false"><path d="M1 6 Q6.5 1 12 6 T23 6 T34 6 T45 6 T56 6 T67 6 T78 6 T89 6 T100 6 T111 6"/></svg>';

export function getStartedHtml(install: string, icon: (name: string) => string): string {
  // The overviews' wrapper, inset and breakpoint (the owner, 2026-12-03); the header stays special: the topic
  // cards inside it, its height from them.
  return `<div class="page-wrap docs-overview start-page"><header class="start-header"><div class="start-header__art" aria-hidden="true">${art('swell', 'header')}</div><div class="start-header__body"><div class="start-marks">${mark('flower')}${mark('pixelTriangle')}${mark('clover4Leaf')}</div><h1>Get started</h1><p>${shaking.count} components in TypeScript, from installation to a themed page.<br>Choose the APIs and styles your application needs.</p><nav class="start-topics" aria-label="Get started topics">${getStartedSections.map(section => linkCard(section.title, section.href, section.summary, icon(section.icon), 'h2')).join('')}</nav></div></header>
  ${getStartedSections.map((section, index) => `<section class="start-section" id="${section.id}" aria-labelledby="${section.id}-title"><div class="start-section__picture" aria-hidden="true">${art(section.shape, section.id)}<span class="start-section__mark">${mark(section.mark)}</span></div><div class="start-section__content"><h2 id="${section.id}-title">${escapeHTML(section.title)}</h2><p class="start-intro">${escapeHTML(section.text)}</p>${section.id === 'install' ? `<div class="start-install">${install}</div>` : ''}<div class="start-cards">${section.cards.map(c => linkCard(c.name, c.href, c.summary, icon(section.icon))).join('')}</div>${index < getStartedSections.length - 1 ? separator : ''}</div></section>`).join('')}</div>`;
}

/** The same content and destinations for crawlers and text clients. */
export function getStartedMarkdown(): string {
  return `# Get started\n\n${shaking.count} components in TypeScript, from installation to a themed page.\n\n` + getStartedSections.map(section => `## ${section.title}\n\n${section.text}\n\n${section.id === 'install' ? PACKAGE_MANAGERS.map(manager => `\`\`\`sh\n${manager.command} ${installSpecifier(mtrlVersion)}\n\`\`\`\n`).join('\n') + '\n' : ''}${section.cards.map(c => `- [${c.name}](${c.href}): ${c.summary}`).join('\n')}`).join('\n\n') + '\n';
}
