// The components overview's cards: each visual is mtrl's own element, `<m-*>`
// from mtrl/elements, in the playground's defaults where they fit a card. The
// markup is rendered here; src/client/catalog.ts defines the elements.
//
// The overlay cards build theirs from the same factory in a live host
// (src/client/catalog/<slug>.ts): a trigger inside the card, and the real
// overlay, which opens in the top layer or as a modal and closes normally.
import 'material/components/scaffold/server';
import { symbols } from '../shared/icons';
import { addonSlugs } from '../shared/addons';
import { components, componentSlugs, type ComponentSlug } from '../shared/components';
import { blogArt } from './blog-art';
import { scopedTokens } from './tokens';
import { renderElement } from 'material/ssr';
import { renderStyles } from './playground-panel';
import { serverRender } from './server-render';

/** The visual's class, where mtrl's tokens are set. */
export const CATALOG_SCOPE = 'catalog-visual';
/** mtrl's non-colour tokens on the visuals: their colours inherit the page's
 * chosen theme from <html data-theme>, like every other surface. */
const tokenScope = `:is(.${CATALOG_SCOPE}, .catalog-status)`;
export const catalogTokens = scopedTokens(tokenScope, `:root[data-theme-mode=dark] ${tokenScope}`, undefined, false);

/** The surface elements of the overlays, by component. */
export const SURFACES = { dialog: 'md3-catalog-dialog', menu: 'md3-catalog-menu', snackbar: 'md3-catalog-snackbar', tooltip: 'md3-catalog-tooltip', timepicker: 'md3-catalog-timepicker', datepicker: 'md3-catalog-datepicker', toolbar: 'md3-catalog-toolbar', tabs: 'md3-catalog-tabs', carousel: 'md3-catalog-carousel' } as const;

const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
type Attributes = Record<string, string | number | boolean | undefined>;
const attributes = (attrs: Attributes) => Object.entries(attrs)
  .map(([name, value]) => value === true ? ` ${name}` : value === false || value === undefined ? '' : ` ${name}="${escape(String(value))}"`).join('');
/** An mtrl element: `m('chip', { selected: true }, 'Hiking')`. `content` is markup. */
const m = (name: string, attrs: Attributes = {}, content = '', prefix = 'm') =>
  `<${prefix}-${name}${attributes(attrs)}>${content}</${prefix}-${name}>`;
const text = escape;
const div = (className: string, content: string) => `<div class="${className}">${content}</div>`;

const destinations = [{ value: 'inbox', label: 'Inbox', icon: symbols.inbox }, { value: 'favorites', label: 'Favorites', icon: symbols.heart }, { value: 'sent', label: 'Sent', icon: symbols.send }];
const card = components.card.config({ title: 'A little time outside', subtitle: 'Find your next escape', content: '', media: false, actions: true, variant: 'elevated' });

const visuals: Record<ComponentSlug, string> = {
  accordion: m('accordion-list', { 'data-accordion-preset': 'card', variant: 'surface', dividers: 'full' }),
  avatar: m('avatar', { variant: 'text', text: 'AL', label: 'Ada Lovelace', 'supporting-text': 'Editor' }),
  colorpicker: '<div class="catalog-addon-fallback">Violet · Ocean · Forest · Rose</div>',
  form: '<div class="catalog-addon-fallback">Event registration</div>',
  skeleton: m('skeleton', { variant: 'text', lines: 3, motion: 'wave' }),
  // No server rendering: a sized host the card's script fills with the live list.
  'virtual-list': '<div class="catalog-virtual-list-host" style="height:168px"></div>',
  stepper: m('stepper', { value: 'store', 'label-placement': 'bottom', 'aria-label': 'Order pickup' },
    m('step', { value: 'store', label: 'Store' }, 'Choose a shop.') +
    m('step', { value: 'time', label: 'Pickup' }, 'Choose a time.')),
  // Actions
  button: div('catalog-row', m('button', { variant: 'tonal', size: 's', icon: symbols.arrowBack }, 'Back')
    + m('button', { size: 'm', icon: symbols.edit }, 'Edit')
    + m('button', { variant: 'tonal', size: 's', icon: symbols.arrowForward }, 'Next')) + '<i class="catalog-gesture" aria-hidden="true"></i>',
  'icon-button': div('catalog-row', m('icon-button', { variant: 'outlined', size: 'm', width: 'narrow', icon: symbols.settings, 'aria-label': 'Settings' })
    + m('icon-button', { variant: 'tonal', size: 'm', icon: symbols.edit, 'aria-label': 'Edit' })
    + m('icon-button', { variant: 'filled', size: 'm', width: 'wide', icon: symbols.send, 'aria-label': 'Send' })),
  'button-group': div('catalog-column',
    m('button-group', { kind: 'connected', variant: 'tonal', selection: 'single', size: 's', 'equal-width': true, value: '4', 'aria-label': 'Cup size' },
      [['4', '4 oz'], ['8', '8 oz'], ['12', '12 oz']].map(([value, label]) => m('button-group-item', { value, selected: value === '4', 'selected-icon': symbols.check }, label!)).join(''))
    + div('catalog-row catalog-row--tight', m('icon-button', { variant: 'outlined', size: 'm', width: 'narrow', icon: symbols.accessibilityNew, 'aria-label': 'Accessibility' })
      + m('button', { size: 'm' }, 'Get started')
      + m('icon-button', { variant: 'outlined', size: 'm', width: 'narrow', icon: symbols.language, 'aria-label': 'Language' }))),
  'split-button': m('split-button', { label: 'Add to cart', icon: symbols.shoppingCart, size: 'm', 'trailing-label': 'More cart options' },
    ['Buy now', 'Save for later', 'Add to list'].map(label => m('menu-item', {}, text(label))).join('')),
  // The beverage sizes of m3.material.io/components/segmented-buttons/guidelines (read 2026-12-03).
  'segmented-button': m('segmented-button', { 'aria-label': 'Beverage size' },
    [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']].map(([value, label]) => m('segment', { value: value!, ...(value === 'medium' ? { selected: true } : {}) }, text(label!))).join('')),
  fab: div('catalog-row', m('fab', { variant: 'secondary-container', icon: symbols.edit, 'aria-label': 'Edit, small' })
    + m('fab', { variant: 'primary-container', size: 'large', icon: symbols.edit, 'aria-label': 'Edit, large' })
    + m('fab', { variant: 'tertiary-container', size: 'medium', icon: symbols.edit, 'aria-label': 'Edit, medium' })),
  'extended-fab': m('extended-fab', { variant: 'primary-container', size: 'medium', icon: symbols.add }, 'New task'),
  'fab-menu': m('fab-menu', { open: true, icon: symbols.edit, 'aria-label': 'Create', presentation: 'list' },
    [['first', 'First'], ['second', 'Second'], ['third', 'Third']].map(([value, label]) => m('fab-menu-item', { value, icon: symbols.star }, text(label!))).join('')),
  // Selection & input
  // The parent follows its children: all, some (indeterminate) or none (src/client/catalog/checkbox.ts).
  checkbox: div('catalog-stack', m('checkbox', { 'data-indeterminate': true, 'data-parent': true }, 'Additions')
    + div('catalog-stack catalog-stack--inset', m('checkbox', { 'data-child': true }, 'Pickles') + m('checkbox', { checked: true, 'data-child': true }, 'Tomato'))),
  switch: m('switch', { checked: true, icon: symbols.check, 'supporting-text': 'Stay up to date' }, 'Notifications'),
  // A settings group: its heading, and two choices.
  radios: div('catalog-choice', `<span class="catalog-choice__title" aria-hidden="true">Delivery</span>`
    + m('radios', { value: 'standard', 'aria-label': 'Delivery' }, [['standard', 'Standard'], ['express', 'Express']].map(([value, label]) => m('radio', { value }, label!)).join(''))),
  chips: m('chips', { selection: 'multi', 'aria-label': 'Interests' },
    [['hiking', 'Hiking', true], ['music', 'Music', false], ['food', 'Food', false]].map(([value, label, selected]) => m('chip', { value: String(value), variant: 'filter', selected: selected === true }, String(label))).join('')),
  // A settings screen: Sound, with a slider for each volume beside its icon.
  slider: div('catalog-sound', `<div class="catalog-sound__bar" aria-hidden="true">${symbols.arrowBack}<span>Sound</span></div>`
    + ([[symbols.musicNote, 'Media volume', 60], [symbols.alarm, 'Alarm volume', 25]] as const).map(([icon, label, value]) =>
      `<div class="catalog-sound__row"><span class="catalog-sound__icon" aria-hidden="true">${icon}</span><div class="catalog-sound__control"><span class="catalog-sound__label" aria-hidden="true">${label}</span>${m('slider', { value, min: 0, max: 100, 'aria-label': label, 'show-value': true })}</div></div>`).join('')),
  'text-field': m('text-field', { variant: 'outlined', label: 'Name', placeholder: 'Enter your name', 'supporting-text': 'As you would like it displayed' }),
  select: m('select', { variant: 'outlined', label: 'Fruit', value: 'apple', 'supporting-text': 'Choose a favorite' },
    [['apple', 'Apple'], ['banana', 'Banana'], ['cherry', 'Cherry']].map(([value, label]) => m('select-option', { value }, label!)).join('')),
  // Focus opens the expanded view, with recent places as its suggestions.
  search: m('search', { placeholder: 'Search places', 'aria-label': 'Search places', 'trailing-icon': symbols.mic, 'trailing-label': 'Search by voice' },
    ['Lisbon', 'Kyoto', 'Valparaíso'].map(place => m('search-suggestion', { label: place, icon: symbols.schedule })).join('')),
  datepicker: `<${SURFACES.datepicker}></${SURFACES.datepicker}>`,
  timepicker: `<${SURFACES.timepicker}></${SURFACES.timepicker}>`,
  'scroll-fields': m('scroll-field', { label: 'Minute', values: JSON.stringify(Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))), value: '15', size: 'small', loop: true }),
  // Navigation
  'navigation-rail': m('navigation-rail', { value: 'inbox', 'no-toggle': true, 'aria-label': 'Mail navigation' },
    destinations.map(item => m('navigation-rail-item', { value: item.value, icon: item.icon, ...(item.value === 'inbox' ? { badge: 8 } : {}) }, item.label)).join('')),
  'navigation-bar': m('navigation-bar', { value: 'inbox', 'aria-label': 'Mail navigation' },
    destinations.map(item => m('navigation-bar-item', { value: item.value, icon: item.icon }, item.label)).join('')),
  'navigation-drawer': m('drawer', { open: true, dense: true, value: 'inbox', headline: 'Mail', width: 240, 'aria-label': 'Mail' },
    m('drawer-item', { type: 'section' }, 'Your mailbox', 'md3-catalog') + destinations.map(item => m('drawer-item', { value: item.value, icon: item.icon, ...(item.value === 'inbox' ? { badge: 8 } : {}) }, item.label, 'md3-catalog')).join(''), 'md3-catalog'),
  // A surface: M3's fixed tab row, which <m-tabs> has no attribute for.
  tabs: `<${SURFACES.tabs}></${SURFACES.tabs}>`,
  menu: `<${SURFACES.menu}></${SURFACES.menu}>`,
  'app-bar': m('app-bar', { headline: 'My library', 'no-scroll': true },
    m('icon-button', { slot: 'leading', icon: symbols.menu, 'aria-label': 'Open navigation' }) + m('icon-button', { slot: 'trailing', icon: symbols.heart, 'aria-label': 'Favorite' })),
  // A surface: <m-toolbar>'s item hosts take a tabindex, which a card's link must not hold.
  toolbar: `<${SURFACES.toolbar}></${SURFACES.toolbar}>`,
  // Containment
  card: m('card', { variant: 'elevated', headline: card.header?.title, subhead: card.header?.subtitle },
    (card.buttons ?? []).map(button => m('button', { slot: 'actions', variant: button.variant }, text(String(button.text)))).join('')),
  list: m('list', { selection: 'single', value: '1', 'aria-label': 'Ideas for today' },
    ['Morning walk', 'Read a chapter', 'Try a new recipe'].map((headline, index) => m('list-item', { value: String(index + 1), 'leading-icon': [symbols.heart, symbols.bookmark, symbols.download][index], 'trailing-text': `${(index + 1) * 5} min` }, headline)).join('')),
  // The factory, so it scrolls freely (snap: false): <m-carousel> takes no snap attribute.
  carousel: `<${SURFACES.carousel}></${SURFACES.carousel}>`,
  divider: div('catalog-divider', ['Ideas for today', 'Places to explore', 'Saved for later', 'Recently viewed'].map(label => `<p><i aria-hidden="true"></i>${label}</p>`).join(m('divider'))),
  dialog: `<${SURFACES.dialog}></${SURFACES.dialog}>`,
  'bottom-sheet': m('button', { variant: 'tonal', 'data-catalog-open': 'bottom-sheet' }, 'Show bottom sheet') + m('bottom-sheet', { headline: 'Plan your visit', 'peek-height': 120 }, '<p>Find a new trail, take in the view, and make time for a quiet moment.</p>'),
  'side-sheet': m('button', { variant: 'tonal', 'data-catalog-open': 'side-sheet' }, 'Show side sheet') + m('side-sheet', { headline: 'Details', width: 240 }, '<p>A place for useful context, related information, and supporting actions.</p>'),
  // Communication
  badge: m('navigation-bar', { value: 'inbox', 'aria-label': 'Mail navigation' },
    destinations.map((item, index) => m('navigation-bar-item', { value: item.value, icon: item.icon, badge: [3, undefined, 1][index] }, item.label)).join('')),
  // Wavy and indeterminate: the M3 Expressive form, and it shows the motion.
  progress: div('catalog-stack catalog-stack--progress', m('progress', { shape: 'wavy', indeterminate: true, 'aria-label': 'Uploading files' }) + m('progress', { variant: 'circular', shape: 'wavy', indeterminate: true, 'aria-label': 'Uploading files' })),
  'loading-indicator': m('loading-indicator', { size: 72, 'aria-label': 'Loading your content' }) + m('loading-indicator', { size: 72, contained: true, 'aria-label': 'Loading your content' }),
  snackbar: `<${SURFACES.snackbar}></${SURFACES.snackbar}>`,
  tooltip: `<${SURFACES.tooltip}></${SURFACES.tooltip}>`,
  // Layout
  // Panes beside a rail, as M3's scaffold overview draws it (m3.material.io/foundations/layout/scaffold/overview, read 2026-12-06).
  // The card's render draws it (material/components/scaffold/server, imported for that).
  scaffold: div('catalog-scaffold', m('scaffold', { layout: 'list-detail', 'two-pane-min-width': 200, 'fixed-pane-width': 96, 'list-label': 'Inbox', 'detail-label': 'Message' },
    '<div slot="list" class="catalog-scaffold__pane"></div><div slot="detail" class="catalog-scaffold__pane"></div>')),
};

/** Which part of a device each scene shows: components that live in a screen sit in one. */
type FrameKind = 'picker' | 'floor' | 'top' | 'bottom' | 'middle' | 'left' | 'right' | 'drawer' | 'side';
const frames: Partial<Record<ComponentSlug, FrameKind>> = {
  button: 'floor', 'icon-button': 'side', datepicker: 'picker', timepicker: 'picker',
  'app-bar': 'top', search: 'top', tabs: 'top',
  'navigation-bar': 'bottom', badge: 'bottom', snackbar: 'bottom', toolbar: 'bottom', 'bottom-sheet': 'bottom',
  divider: 'middle', slider: 'middle', 'text-field': 'middle', select: 'middle',
  checkbox: 'left', radios: 'left', chips: 'left', 'navigation-rail': 'left',
  switch: 'right',
  'navigation-drawer': 'drawer', 'side-sheet': 'side',
};
export const statusBar = '<div class="catalog-frame__status" aria-hidden="true"><span data-clock>9:30</span><svg class="status-icons" viewBox="0 0 46 16" width="46" height="16" fill="currentColor"><path d="M8 15 .4 5.6a12 12 0 0 1 15.2 0z"/><path d="M18 15 30 3v12z"/><rect x="36.5" y=".5" width="3" height="1.5" rx=".5" opacity=".38"/><path d="M35 3.5A1.5 1.5 0 0 1 36.5 2h3A1.5 1.5 0 0 1 41 3.5V8h-6z" opacity=".38"/><path d="M35 8h6v5.5a1.5 1.5 0 0 1-1.5 1.5h-3a1.5 1.5 0 0 1-1.5-1.5z"/></svg></div>';
const frame = (kind: FrameKind, content: string) =>
  `<div class="catalog-frame catalog-frame--${kind}">${kind === 'top' ? statusBar : ''}<div class="catalog-frame__screen">${content}</div></div>`;

/**
 * A card's visual: the live component itself, so people can use it where it
 * stands; the card's title, not the visual, is the link to its playground.
 * Its colours inherit the page's chosen theme from <html data-theme>:
 * catalogTokens above carries only mtrl's non-colour tokens on the scope, so
 * nothing here pins Baseline over the theme (layout step 8).
 */
export function catalogVisual(slug: ComponentSlug): string {
  const kind = frames[slug];
  const scene = kind ? frame(kind, visuals[slug]) : visuals[slug];
  return `<div class="${CATALOG_SCOPE} ${CATALOG_SCOPE}--${slug}">${scene}</div>`;
}

/** An overview card: a real <m-card>, the live visual as its media, the text as its content. */
export function catalogCard(slug: ComponentSlug, href: string, deprecated: boolean): string {
  const { name, summary } = components[slug];
  const status = deprecated ? '<span class="catalog-status"><m-badge variant="small" label="Deprecated" color="secondary" aria-hidden="true"></m-badge> Deprecated</span>' : '';
  // Its stage stays live to try; the whole part under it is the link (the owner, 2026-11-30).
  const body = `<div class="component-card__body"><h3><a href="${escape(href)}">${escape(name)}</a></h3><p>${escape(summary)}</p>${status}</div>`;
  // Rendering the card renders the elements in its scene. A demo app bar's headline is not
  // the page's title, so it is not a heading (src/client/catalog/app-bar.ts, once upgraded).
  return renderElement('m-card', { variant: 'filled', class: 'component-card' }, `${catalogVisuals[slug].replace('<div class="', '<div slot="media" class="')}${body}`, renderStyles)
    .replaceAll('<h1 part="headline"', '<h1 part="headline" role="presentation"');
}

/** A listed add-on's preview while its page is not built (src/shared/addons.ts, upcomingAddons): drawn, not live. */
const upcomingVisuals: Record<string, string> = {
  'virtual-list': `<div class="catalog-upcoming catalog-upcoming--virtual-list" aria-hidden="true">${['Ada Lovelace', 'Alan Turing', 'Grace Hopper', 'Hedy Lamarr', 'Katherine Johnson']
    .map((name, index) => `<div class="catalog-upcoming__row"><span class="catalog-upcoming__avatar">${name.split(' ').map(word => word[0]).join('')}</span><span>${name}</span><span class="catalog-upcoming__meta">${(index + 1).toLocaleString('en')} of 10,000</span></div>`).join('')}</div>`,
  accordion: `<div class="catalog-upcoming catalog-upcoming--accordion" aria-hidden="true">${[['Workshop details', true], ['Venue', false], ['Schedule', false]]
    .map(([label, open]) => `<div class="catalog-upcoming__section${open ? ' catalog-upcoming__section--open' : ''}"><div class="catalog-upcoming__header"><span>${label}</span><svg viewBox="0 0 24 24" width="24" height="24"><path d="${open ? 'm7.4 15.4 4.6-4.6 4.6 4.6L18 14l-6-6-6 6Z' : 'M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6Z'}" fill="currentColor"/></svg></div>${open ? '<p>Saturday, 10:00 to 16:00. Bring a laptop.</p>' : ''}</div>`).join('')}</div>`,
};

/** A listed add-on's card before its page exists: the same <m-card>, its title not a link, marked Coming soon. */
export function upcomingCard(slug: string, name: string, summary: string): string {
  const visual = `<div slot="media" class="${CATALOG_SCOPE} ${CATALOG_SCOPE}--${slug}">${upcomingVisuals[slug] ?? ''}</div>`;
  const body = `<div class="component-card__body"><h3>${escape(name)}</h3><p>${escape(summary)}</p><span class="catalog-status catalog-status--upcoming">Coming soon</span></div>`;
  return renderElement('m-card', { variant: 'filled', class: 'component-card component-card--upcoming' }, visual + body, renderStyles);
}

const ART_PLACE = '<span data-art-place=""></span>';
/** A docs overview card: the same <m-card> as a component's, without the visual. */
export function docCard({ name, href, summary, kicker, date, hero, art, media }: { name: string; href: string; summary: string; kicker?: string; date?: string; hero?: string; art?: string; media?: string }): string {
  // A blog post's card carries its date over the title.
  const over = kicker ? `<p class="doc-card__kicker">${date ? `<time datetime="${escape(date)}">${escape(kicker)}</time>` : escape(kicker)}</p>` : '';
  const body = `<div class="doc-card__body">${over}<h3><a href="${escape(href)}">${escape(name)}</a></h3><p>${escape(summary)}</p></div>`;
  // A blog post's card: the live component it is about as its media, as a component's card (catalogCard).
  // Its own art first (src/server/blog-art.ts), on a catalog stage.
  const own = blogArt(art);
  // Or the media it brings, as the patterns' cards do (src/server/patterns.ts).
  // One that holds a scaffold comes drawn already (scaffold/server), which the card's own drawing refuses: it goes in after.
  const drawn = !media && own?.includes('<template shadowrootmode') ? serverRender(own) : '';
  const visual = media ? media : own ? `<div slot="media" class="${CATALOG_SCOPE} ${CATALOG_SCOPE}--blog-art">${drawn ? ART_PLACE : own}</div>`
    : hero && hero in catalogVisuals ? catalogVisuals[hero as ComponentSlug].replace('<div class="', '<div slot="media" class="') : '';
  const card = renderElement('m-card', { variant: 'filled', class: visual ? 'doc-card doc-card--post' : 'doc-card' }, visual + body, renderStyles);
  if (drawn && !card.includes(ART_PLACE)) throw new Error(`The card of ${name} has no place for its art`);
  return drawn ? card.replace(ART_PLACE, () => drawn) : card;
}

/** Every visual, for the checks. */
export const catalogVisuals = Object.fromEntries([...componentSlugs, ...addonSlugs].map(slug => [slug, catalogVisual(slug)])) as Record<ComponentSlug, string>;
