import { renderElement } from 'material/ssr';
import { treeShaking } from './sizes';
import { components, componentSlugs } from '../shared/components';
import { frameworkHref, escapeHTML, PACKAGE_MANAGERS, installSpecifier } from './content';
import { mtrlVersion } from './tokens';
import { renderStyles } from './playground-panel';
import { shapePath } from '../shared/shape-library';
import { WAVES_DEFAULTS, wavesMarkup, type WavesShape } from '../client/hero-waves';

export const GET_STARTED_HREF = '/get-started/';
export const START_GUIDES = ['why-material', 'getting-started', 'upgrading'];
const shaking = treeShaking(Object.fromEntries(componentSlugs.map(slug => [slug, components[slug].name])), []);
const card = (name: string, href: string, summary: string) => ({ name, href, summary });
export const getStartedSections = [
  { id: 'why-material', title: 'Why material', shape: 'petals', mark: 'flower',
    text: `${shaking.count} components. ${shaking.core} KB core; from ${shaking.min} KB gzip/component.`,
    cards: [card('Why material', '/docs/why-material/', 'Coverage, browser support and implementation limits.'), card('Bundle size', '/docs/bundle-size/', 'Measured JavaScript and stylesheet costs, component by component.')] },
  { id: 'expressive', title: 'Material 3 Expressive in code', shape: 'ribbons', mark: 'burst',
    text: 'Colour, shape, size, motion and containment.',
    // Google Design research, read 2026-12-01. Implementation links below describe this package.
    source: 'https://design.google/library/expressive-material-design-google-research',
    cards: [...([['button-group', 'Connected buttons with single or multiple selection.'], ['split-button', 'A primary action paired with a menu button.'], ['fab-menu', 'Related actions in a list or menu.'], ['loading-indicator', 'Looping shapes and reduced-motion behaviour.'], ['toolbar', 'Roving keyboard focus, actions and an optional FAB.'], ['progress', 'Linear or circular progress, with optional waves.']] as const).map(([slug, summary]) => card(components[slug]!.name, `/components/${slug}/`, summary)), card('Architecture', '/docs/architecture/', 'Composition, lifecycle and the component APIs.')] },
  { id: 'install', title: 'Install', shape: 'dunes', mark: 'pixelTriangle',
    text: 'Install material, import its styles, render a component.',
    cards: [card('Getting started', '/docs/getting-started/', 'The first import, stylesheet and component.'), card('Upgrading', '/docs/upgrading/', 'Changes in 3.17 and compatibility with 3.16.')] },
  { id: 'your-framework', title: 'Your framework', shape: 'rings', mark: 'clover4Leaf',
    text: 'Choose factories, elements, React, Vue, Svelte or Solid.',
    cards: [['vanilla', 'Factory'], ['html', 'Web Components'], ['react', 'React'], ['vue', 'Vue'], ['svelte', 'Svelte'], ['solid', 'Solid']].map(([id, name]) => card(name!, frameworkHref(id!), `Imports, rendering and events${id === 'vanilla' ? ' with JavaScript factories' : ` in ${name}`}.`)) },
  { id: 'make-it-yours', title: 'Make it yours', shape: 'pebbles', mark: 'cookie6Sided',
    text: 'Choose your colour roles and per-component styles.',
    cards: [card('Theming', '/docs/theming/', 'Built-in themes, generated schemes and contrast.'), card('Stylesheets', '/docs/stylesheets/', 'Per-component CSS, theme sheets and load order.')] },
] as const;

const mark = (name: Parameters<typeof shapePath>[0]) => `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path d="${shapePath(name)}"/></svg>`;
const art = (shape: WavesShape, seed: string) => wavesMarkup({ ...WAVES_DEFAULTS, shape, seed: `get-started-${seed}`, waves: 5 });
const destinationIcon = (href: string) => href.startsWith('/components/') ? 'add_circle' : START_GUIDES.some(slug => href === `/docs/${slug}/`) ? 'apps' : 'code';
const linkCard = (name: string, href: string, summary: string, icon: string) => renderElement('m-card', { variant: 'filled', class: 'doc-card start-card' }, `<div class="doc-card__body"><span class="start-card__badge" aria-hidden="true">${mark('cookie4Sided').replace('<svg ', '<svg class="start-card__shape" ')}<span class="start-card__icon">${icon}</span></span><h3><a href="${escapeHTML(href)}">${escapeHTML(name)}</a></h3><p>${escapeHTML(summary)}</p></div>`, renderStyles);
const separator = '<svg class="start-wave" viewBox="0 0 120 12" aria-hidden="true" focusable="false"><path d="M0 6 Q5 0 10 6 T30 6 T50 6 T70 6 T90 6 T110 6 T130 6"/></svg>';

export function getStartedHtml(install: string, icon: (name: string) => string): string {
  return `<div class="page-wrap start-page"><header class="start-header"><div class="start-header__art" aria-hidden="true">${art('swell', 'header')}</div><div class="start-header__body"><div class="start-marks">${mark('flower')}${mark('pixelTriangle')}${mark('clover4Leaf')}</div><h1>Get started</h1><p>${shaking.count} components in TypeScript, from installation to a themed page.<br>Choose the APIs and styles your application needs.</p><nav class="start-topics" aria-label="Get started topics">${getStartedSections.map(section => linkCard(section.title, `#${section.id}`, section.id === 'expressive' ? 'Components, shapes and motion implemented as APIs.' : section.id === 'install' ? 'Package managers and the first component.' : section.id === 'your-framework' ? 'The six ways to use the components.' : section.cards[0].summary, icon(destinationIcon(section.cards[0].href)))).join('')}</nav></div></header>
  ${getStartedSections.map((section, index) => `<section class="start-section" aria-labelledby="${section.id}"><div class="start-section__picture" aria-hidden="true">${art(section.shape, section.id)}<span class="start-section__mark">${mark(section.mark)}</span></div><div class="start-section__content"><span class="start-index">0${index + 1}</span><h2 id="${section.id}">${escapeHTML(section.title)}</h2><p class="start-intro">${'source' in section ? `<a class="text-link" href="${section.source}">${escapeHTML(section.text)}</a>` : escapeHTML(section.text)}</p>${section.id === 'install' ? `<div class="start-install">${install}</div>` : ''}<div class="start-cards">${section.cards.map(c => linkCard(c.name, c.href, c.summary, icon(destinationIcon(c.href)))).join('')}</div>${index < getStartedSections.length - 1 ? separator : ''}</div></section>`).join('')}</div>`;
}

/** The same content and destinations for crawlers and text clients. */
export function getStartedMarkdown(): string {
  return `# Get started\n\n${shaking.count} components in TypeScript, from installation to a themed page.\n\n` + getStartedSections.map(section => `## ${section.title}\n\n${'source' in section ? `[${section.text}](${section.source})` : section.text}\n\n${section.id === 'install' ? PACKAGE_MANAGERS.map(manager => `\`\`\`sh\n${manager.command} ${installSpecifier(mtrlVersion)}\n\`\`\`\n`).join('\n') + '\n' : ''}${section.cards.map(c => `- [${c.name}](${c.href}): ${c.summary}`).join('\n')}`).join('\n\n') + '\n';
}
