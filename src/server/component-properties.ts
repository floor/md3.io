// A component's Overview by property (the owner, 2026-11-26): one section per property, its
// values side by side in one stage, labelled. The stage is the page itself, no iframe: the
// markup is material's elements, server-rendered, inside a `catalog-visual--<slug>` box that
// the catalog script upgrades as it scrolls into view (src/client/catalog.ts), as the
// overview cards and the component heroes are. The sentences follow the component's API
// table (docs/components/<slug>.md).
import { createHash } from 'node:crypto';
import { renderScaffold } from 'material/components/scaffold/server';
import { checkboxMark } from '../shared/list-checkbox';
import { symbolFile, symbols } from '../shared/icons';
import { statusBar } from './catalog';
import { highlightCode } from './content';
import { FRAMEWORKS, type ElementMeta, type Framework } from '../shared/frameworks';
import { exampleCode } from './example-block';
import { elementMeta } from './elements-meta';
import { components } from '../shared/components';
import { MENU_PROPERTIES, MENU_SPLIT, MENU_TRIGGERS, type MenuScene } from '../shared/content/menu-properties';
import { nameIcons } from '../shared/icon-code';
import { codeSet } from './code-set';
import { frameworkLogo } from './playground-panel';
import { serverRender } from './server-render';
import { carouselPhoto, carouselPhotoUrl, carouselPhotos, type CarouselVariant } from '../shared/carousel-photos';
import { photoFilter } from '../shared/photo-filter';
import { renderPlaygrounds, type PlaygroundTools } from '../client/components/playground/render';
import { renderFrame, resolveLayout, type PlaygroundLayout } from '../client/components/playground/layouts';
import { validatePlaygroundPage, type PlaygroundPageSpec, type PlaygroundValueSpec } from '../client/components/playground/schema';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ADDON_NOTES, ADDON_PROPERTIES } from './addon-properties';
import { SETTINGS_MONTHS } from '../shared/content/scroll-fields';

/** An overview carousel: its chosen photos first, then the layout's collection, forty in all (the owner, 2026-12-02: way more photos). */
const overviewPhotos = (layout: CarouselVariant, chosen: number[] = []) => {
  const first = chosen.map(carouselPhoto);
  return [...first, ...carouselPhotos(layout).filter(photo => !chosen.includes(photo.id))].slice(0, Math.max(40, first.length));
};

const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
type Attributes = Record<string, string | number | boolean | undefined>;
const attributes = (attrs: Attributes) => Object.entries(attrs)
  .map(([name, value]) => value === true ? ` ${name}` : value === false || value === undefined ? '' : ` ${name}="${escape(String(value))}"`).join('');
const m = (name: string, attrs: Attributes = {}, content = '') => `<m-${name}${attributes(attrs)}>${content}</m-${name}>`;

export interface PropertySection {
  /** The property's name in the API, and the section's id. */
  key: string;
  title: string;
  text: string;
  /** Optional pre-rendered inline HTML for `text` (links, bold, code). */
  textHtml?: string;
  /** The values shown side by side, each with the markup that shows it. */
  /** `name` is the legend's wording (the label, capitalised, otherwise). */
  /** `config` is the value as the component's options: the frameworks' code comes from it (codesOf);
   *  `vanilla` writes the vanilla code out where the generator has none. */
  values: readonly { label: string; markup: string; name?: string; config?: Record<string, unknown>; vanilla?: string; tools?: PlaygroundTools; slug?: string; after?: string; items?: { label: string; config: Record<string, unknown>; slug?: string }[] }[];
  /** The stage lays the values out in a column (wide or tall values). */
  stack?: boolean; pairs?: boolean; quads?: boolean;
  /** Room above each value for an open menu, and between them. */
  menus?: boolean;
  /** A figure of the parts: its legend names them, numbered as the callouts are. */
  anatomy?: readonly string[];
  /** Every value on one stage, one block: its code holds them all (small components, compared side by side). */
  set?: boolean;
  /** One value alone: shown without a number or a legend. */
  single?: boolean;
  /** Each value in a block of its own, one under the other (values that act on their own, such as dialogs). */
  apart?: boolean;
  /** Apart blocks side by side rather than one under the other (values narrow enough to share the width). */
  row?: boolean;
  /** An apart block's icon buttons (open again, code, mode): components/playground/render.ts. */
  tools?: PlaygroundTools;
}

// The button family, the overlays and the app bar: data/overview.

// The drawer's example is a mail app, as M3's own drawer: the boxes, a divider, personal folders.
const mailboxes: Record<string, string[][]> = {
  // A fourth field marks a message unread: the Inbox's badge counts them.
  inbox: [['Ali Connors', 'Brunch this weekend?', '10:12', 'unread'], ['Sandra Adams', 'Summer BBQ', '9:41', 'unread'], ['Trevor Hansen', 'Oui oui', 'Yesterday', 'unread'], ['Britta Holt', 'Birthday gift', 'Yesterday'], ['Lee Chen', 'Recipe to try', 'Mon'], ['Jordan Price', 'Weekend hike', 'Sun']],
  outbox: [['To Ali Connors', 'Re: Brunch this weekend?', 'Sending'], ['To the team', 'Notes from Friday', 'Sending']],
  favorites: [['Sandra Adams', 'Summer BBQ', '9:41'], ['Lee Chen', 'Recipe to try', 'Mon'], ['Mia Torres', 'Holiday photos', 'Oct 28']],
  trash: [['Newsletter', 'This week in gardening', 'Tue'], ['Store', 'Your receipt', 'Oct 27']],
  work: [['Dana Kim', 'Quarterly plan', '11:02'], ['Omar Said', 'Design review notes', 'Mon'], ['Priya Nair', 'Hiring update', 'Fri']],
  travel: [['Air North', 'Your boarding pass', 'Sat'], ['Harbour Hotel', 'Booking confirmed', 'Oct 29']],
};
const mailNames: Record<string, string> = { inbox: 'Inbox', outbox: 'Outbox', favorites: 'Favorites', trash: 'Trash', work: 'Work', travel: 'Travel' };
const unread = mailboxes.inbox!.filter(row => row[3] === 'unread').length;
const mailItems = (count = true) => [
  m('navigation-drawer-item', { value: 'inbox', icon: symbols.inbox, 'selected-icon': symbols.inboxFill, ...(count ? { badge: unread, 'badge-label': `${unread} unread` } : {}) }, 'Inbox'),
  m('navigation-drawer-item', { value: 'outbox', icon: symbols.send }, 'Outbox'), m('navigation-drawer-item', { value: 'favorites', icon: symbols.heart }, 'Favorites'), m('navigation-drawer-item', { value: 'trash', icon: symbols.delete }, 'Trash'),
  m('navigation-drawer-item', { type: 'divider' }), m('navigation-drawer-item', { type: 'section' }, 'Personal folders'),
  m('navigation-drawer-item', { value: 'work', icon: symbols.folder }, 'Work'), m('navigation-drawer-item', { value: 'travel', icon: symbols.folder }, 'Travel'),
].join('');

// Navigation: rail, bar, drawer and app bar as elements, each in a phone-width box; tabs and
// toolbar as catalog surfaces, one per value (src/client/catalog/tabs.ts and toolbar.ts).
const screen = (content: string, kind = 'wide') => `<div class="property-screen property-screen--${kind}">${content}</div>`;
// The app bar is laid out absolutely inside its element: the box gives it the large type's height.
const appBar = (type: string) => screen(m('app-bar', { type, headline: 'My library', 'no-scroll': true },
  m('icon-button', { slot: 'leading', icon: symbols.menu, 'aria-label': 'Open navigation' }) + m('icon-button', { slot: 'trailing', icon: symbols.heart, 'aria-label': 'Favorite' })), 'appbar');
// The top of a phone: an app bar over a list that scrolls under it. With `scrollTarget` the bar follows
// that list (its scrolled state, and a medium or large bar compresses), as the app bar's document says.
const library = [['Mirror lake', 'Waterhouse'], ['Honeydew', 'Waterhouse'], ['Paper boats', 'The Lindens'], ['Northern line', 'Ada Vale'], ['Glasshouse', 'The Lindens'],
  ['Slow river', 'Ada Vale'], ['Small hours', 'Waterhouse'], ['Harbour lights', 'The Lindens'], ['Open water', 'Ada Vale'], ['Late bloom', 'Waterhouse']];
let screens = 0;
const phoneTop = (type: string, follow = false, scrolled = false) => {
  const id = `property-scroll-${++screens}`;
  // The phone's status bar (the time, signal, battery), as the overview cards' frames show it.
  return `<div class="property-top property-top--${type}"><div class="property-top__screen">${statusBar}<div class="property-top__body">`
    + m('app-bar', { type, headline: 'My library', ...(follow ? { 'scroll-target': id } : { 'no-scroll': true }) },
      m('icon-button', { slot: 'leading', icon: symbols.menu, 'aria-label': 'Open navigation' }) + m('icon-button', { slot: 'trailing', icon: symbols.heart, 'aria-label': 'Favorite' }))
    // The library, material's list (FLO-1740), in the element the bar follows as it scrolls.
    + `<div class="property-top__list" id="${id}" tabindex="0" aria-label="My library"${scrolled ? ' data-start-scroll' : ''}>`
    + m('list', { 'aria-label': 'My library', selection: 'none' }, library.map(([title, artist]) => m('list-item', { headline: title!, 'supporting-text': artist! })).join(''))
    + `</div></div></div></div>`;
};
// The variants, as M3's figure: each bar alone, at its own height, stacked and numbered.
const variantBar = (type: string, insetLayout?: string, subtitle?: string, titleAlign?: string) => `<div class="property-bar property-bar--${type}">` + m('app-bar', { type, headline: 'Headline', 'no-scroll': true, 'inset-layout': insetLayout, subtitle, 'headline-align': titleAlign },
  m('icon-button', { slot: 'leading', icon: symbols.arrowBack, 'aria-label': 'Back' }) + m('icon-button', { slot: 'trailing', icon: symbols.search, 'aria-label': 'Search' })
  + m('icon-button', { slot: 'trailing', icon: symbols.heart, 'aria-label': 'Favorite' })) + '</div>';
// The medium bar's anatomy, as M3's figure: container, leading button, trailing icons, headline.
const appBarAnatomy = () => `<div class="property-anatomy property-anatomy--bar"><div class="property-bar property-bar--medium">` + m('app-bar', { type: 'medium', headline: 'Headline', 'no-scroll': true, 'data-anatomy': true, 'data-part-shadow': '[class*=headline]:4:bottom' },
  m('icon-button', { slot: 'leading', icon: symbols.arrowBack, 'aria-label': 'Back', 'data-part': '2', 'data-part-side': 'top' }) + m('icon-button', { slot: 'trailing', icon: symbols.search, 'aria-label': 'Search', 'data-part': '3', 'data-part-side': 'top' })
  + m('icon-button', { slot: 'trailing', icon: symbols.heart, 'aria-label': 'Favorite', 'data-part': '3', 'data-part-side': 'top' })) + '</div></div>';
// The app bar's anatomy, a numbered figure; its variants and scroll states are playgrounds (data/overview/app-bar.json).
const appBarAnatomySection: PropertySection = { key: 'anatomy', title: 'Anatomy', text: 'The parts of an app bar: a medium bar here; the small bar has the same, on one row.',
  values: [{ label: 'anatomy', markup: appBarAnatomy() }], anatomy: ['Container', 'Leading button', 'Trailing icons', 'Headline'] };
// A value's code in every framework, from its config: the documentation examples' generator (exampleCode:
// vanilla from the factory, the others from the element's spec). A section may write the vanilla code out
// (`vanilla`) where the value needs more than its config, as the dialog's radios.
// A value may be another component's code (a split button's menu), and add to the vanilla code.
const codesOf = (page: string, value: { config?: Record<string, unknown>; vanilla?: string; slug?: string; after?: string; items?: { label: string; config: Record<string, unknown>; slug?: string }[] }): Partial<Record<Framework, string>> => {
  if (value.items) {
    const codes = codeSet(value.items.map(item => ({ label: item.label, code: exampleCode({ slug: item.slug ?? page, config: item.config, handlers: [], actions: [] }).code })));
    return codes.vanilla ? { ...codes, vanilla: nameIcons(codes.vanilla) } : codes;
  }
  const slug = value.slug ?? page;
  const generated = value.config ? exampleCode({ slug, config: value.config, handlers: [], actions: [] }).code : {};
  // An app bar following an element (scroll-target): the factory follows the window only, so its code follows
  // the element with the factory's own API (FLO-1752: the factory has no scroll target option).
  const target = slug === 'app-bar' && typeof value.config?.scrollTarget === 'string' ? value.config.scrollTarget : null;
  if (target && value.config) {
    const { scrollTarget: _, ...factoryConfig } = value.config;
    generated.vanilla = exampleCode({ slug, config: factoryConfig, handlers: [], actions: [] }).code.vanilla
      + `\n// It follows the library's scrolling: the factory follows the window, so the list tells it.\nconst library = document.getElementById('${target}');\nlibrary.addEventListener('scroll', () => topBar.setScrollState(library.scrollTop > 0));\n`;
  }
  // The date picker's factory has no open option: its code opens it.
  if (slug === 'datepicker' && value.config?.open) {
    const { open: _, ...factoryConfig } = value.config;
    generated.vanilla = `${exampleCode({ slug, config: factoryConfig, handlers: [], actions: [] }).code.vanilla}datePicker.open();\n`;
  }
  // Icons as named imports (`visibilityIcon`), as the other frameworks' code has them, not their markup.
  if (generated.vanilla && value.after) generated.vanilla += value.after;
  if (generated.vanilla) generated.vanilla = nameIcons(generated.vanilla);
  return value.vanilla ? { ...generated, vanilla: value.vanilla } : generated;
};

// The full-screen variant: a task with fields to fill in, which M3 gives a full-screen dialog on compact windows only;
// its close icon leaves it and Save keeps it (https://m3.material.io/components/dialogs/guidelines, read 2026-12-05).
const NEW_ALARM = '<div class="new-alarm">'
  + '<m-text-field variant="outlined" label="Time" value="6:30 AM"></m-text-field>'
  + '<m-text-field variant="outlined" label="Label" value="Morning run"></m-text-field>'
  + '<m-select variant="outlined" label="Repeat" value="weekdays"><m-select-option value="never">Never</m-select-option><m-select-option value="weekdays">Weekdays</m-select-option><m-select-option value="daily">Every day</m-select-option></m-select>'
  + '</div>';
const newAlarmDialog = () => ({
  config: { title: 'New alarm', size: 'fullscreen', open: true, content: NEW_ALARM, buttons: [{ text: 'Save', variant: 'text', closeDialog: true }] },
  vanilla: `import { createDialog } from 'material';

const dialog = createDialog({
  title: 'New alarm',
  size: 'fullscreen',
  content: \`
    <m-text-field variant="outlined" label="Time" value="6:30 AM"></m-text-field>
    <m-text-field variant="outlined" label="Label" value="Morning run"></m-text-field>
    <m-select variant="outlined" label="Repeat" value="weekdays">…</m-select>\`,
  buttons: [{ text: 'Save', variant: 'text', closeDialog: true }],
});
dialog.open();`,
});

// The dialog sections' values: the alarm sound dialog with the one option that shows it.
const alarmDialog = (option: Record<string, unknown>) => {
  const lines = Object.entries(option).map(([key, value]) => `  ${key}: ${JSON.stringify(value).replace(/"/g, "'")},`).join('\n');
  return {
    // Its content, the four sounds, as every framework's code writes it (the preview's radios, nothing chosen).
    config: { title: 'Alarm sound', ...option, open: true, content: `<m-radios name="alarm-sound">${['None', 'Bright', 'Chimes', 'Waves'].map(label => `<m-radio value="${label.toLowerCase()}">${label}</m-radio>`).join('')}</m-radios>`,
      buttons: [{ text: 'Cancel', variant: 'text', closeDialog: true }, { text: 'OK', variant: 'text', closeDialog: true }] },
    vanilla: `import { createDialog, createRadios } from 'material';

const dialog = createDialog({
  title: 'Alarm sound',
${lines}
  buttons: [
    { text: 'Cancel', variant: 'text', closeDialog: true },
    { text: 'OK', variant: 'text', closeDialog: true },
  ],
});
const sounds = createRadios({
  name: 'alarm-sound',
  options: ['None', 'Bright', 'Chimes', 'Waves'].map(label => ({ value: label.toLowerCase(), label })),
});
dialog.getContentElement().append(sounds.element);
dialog.open();`,
  };
};
/** A string as the generated code writes it: single-quoted. */
const quoted = (text: string) => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
/**
 * A phone screen with a carousel at its top (the carousel's header and At a glance, as M3's figures): `count` photos
 * at most, alone as M3's are (each named by its alt text), `height` tall (200px), then what the screen adds below. Its code is the whole
 * screen: the carousel's own generated code first, then the parts below, appended in order.
 */
function carouselScreen(slug: string, settings: Record<string, unknown>, below: { markup: string; code: string; imports: string[]; parts: string[] }, frame?: PlaygroundLayout) {
  const { layout, photos, count, height = 200, ...options } = settings as { layout: CarouselVariant; photos?: number[]; count?: number; height?: number };
  const { markup, config } = elementOf(slug, { ...options, ...(layout === 'multi-browse' ? {} : { variant: layout }), ariaLabel: 'Places to explore',
    slides: overviewPhotos(layout, photos).slice(0, count).map(photo => ({ image: carouselPhotoUrl(layout, photo.id), alt: `${photo.title}, ${photo.location}` })) });
  const carousel = exampleCode({ slug, config, handlers: [], actions: [] }).code.vanilla ?? '';
  const vanilla = nameIcons(carousel
    .replace("import { createCarousel } from 'material';", `import { ${['createCarousel', ...below.imports].join(', ')} } from 'material';`)
    .replace(/carousel\.element\.style\.height = [^\n]*\n/, `carousel.element.style.height = '${height}px';\n`)
    .replace(/document\.body\.append\(carousel\.element\);\n?$/, '')
    + below.code + `\ndocument.body.append(${['carousel.element', ...below.parts].join(', ')});\n`);
  // Its width on the element: the server lays its items out at the width it is written (material/ssr, the carousel's
  // authored-width preview), so the first paint is the upgraded one (the owner, 2026-12-17: the header's photos moved
  // on load). The phone's screen, less its 8px frame each side and the carousel's 16px margins (catalog.css).
  const width = frame?.frame === 'phone' && frame.width ? frame.width - 2 * 8 - 2 * 16 : 0;
  return { config, vanilla, markup: `<div class="property-app property-app--carousel">${markup.replace(/ style="[^"]*"/, ` style="${width ? `width: ${width}px; ` : ''}height: ${height}px"`)}${below.markup}</div>` };
}
/** A figure drawn by a catalog script (src/client/catalog), from its code's options; its scene is what is no option. */
const figureOf = (slug: string, config: Record<string, unknown>, scene?: Record<string, unknown>) =>
  `<md3-catalog-${slug}-figure class="property-surface" data-playground-surface="events" config="${escape(JSON.stringify(config))}"${scene ? ` scene="${escape(JSON.stringify(scene))}"` : ''}></md3-catalog-${slug}-figure>`;
// Containment: card as elements; dialog as catalog surfaces, one per value (catalog/dialog.ts);
// the sheets standard (not modal), open in a screen box.
// The card's anatomy, as M3's figure: numbered callouts on its parts (catalog/card.ts places them
// on the parts it measures, so they follow the font and the theme).
const anatomyParts = ['Container', 'Media', 'Headline', 'Subhead', 'Supporting text', 'Actions'];
const anatomyCard = () => `<div class="property-anatomy">${m('card', { variant: 'elevated', 'data-anatomy': true, 'data-container-at': 0.2 },
  '<div slot="media" class="property-anatomy__media" data-part="2" data-part-side="right"></div>'
  + '<span slot="headline" data-part="3">Headline</span><span slot="subhead" data-part="4">Subhead</span>'
  + '<p data-part="5">Explain more about the topic shown in the headline and subhead through supporting text.</p>'
  + m('button', { slot: 'actions', variant: 'outlined' }, 'Action') + m('button', { slot: 'actions', variant: 'filled', 'data-part': '6', 'data-part-side': 'right' }, 'Action'))}</div>`;
const cardAnatomy: PropertySection[] = [
  { key: 'anatomy', title: 'Anatomy', text: 'The parts of a card, top to bottom, in the order the card places them.',
    values: [{ label: 'anatomy', name: 'Anatomy', markup: anatomyCard() }], anatomy: anatomyParts },
];
const sheetText = '<p class="property-sheet__text">A place for useful context, related information and settings.</p>';
const sideSheet = (position: string) => screen(`<div class="property-sheet-page">Page content</div>` + m('side-sheet', { open: true, headline: 'Details', width: 220, position }, sheetText), 'sheet');
const bottomSheet = (attrs: Attributes) => screen(`<div class="property-sheet-page">Page content</div>` + m('bottom-sheet', { open: true, headline: 'Plan your visit', ...attrs }, sheetText), 'sheet');
// A modal sheet opens in the top layer, over the whole page: its figure is the sheet in place with the
// scrim a modal sheet has, drawn in the screen.
const scrim = '<div class="property-sheet-scrim" data-playground-scrim aria-hidden="true"></div>';
// The side sheet's scene: a shop's lamps, the sheet its filters; the bottom sheet's, a city and a place in it.
// The shop's lamps, a two-line list as M3's: the name, the price under it. Beside a standard sheet, the page
// keeps clear of it (at the end or the start); a modal one lies over it.
const lamps = [['Arc floor lamp', '€189'], ['Linen table lamp', '€69'], ['Brass reading lamp', '€119'], ['Paper pendant', '€45']];
const shopPage = (beside = '') => `<div class="property-shop${beside ? ` property-shop--beside-${beside}` : ''}"><h3>Lamps</h3>${m('list', { 'aria-label': 'Lamps', selection: 'none' }, lamps.map(([name, price]) => m('list-item', { headline: name, 'supporting-text': price })).join(''))}</div>`;
const filters = () => `<div class="property-shop__filters">${m('checkbox', { checked: true }, 'Floor lamps')}${m('checkbox', { checked: true }, 'Table lamps')}${m('checkbox', {}, 'Pendants')}${m('checkbox', {}, 'Under €100')}</div>`;
// data-playground-surface: the property block follows the sheet's open attribute (components/playground).
const sideOf = (attrs: Attributes, modal = false) => screen(`${shopPage(modal ? "" : String(attrs.position ?? "end"))}${modal ? scrim : ''}` + m('side-sheet', { open: true, 'data-playground-surface': 'attribute', headline: 'Filters', width: 220, ...attrs }, filters()), 'sheet');
// A sheet value's code: the factory's options for what the figure shows.
const sideCode = (options: Record<string, unknown>) => ({ config: { title: 'Filters', width: 220, ...options } });
const bottomCode = (options: Record<string, unknown>) => ({ config: { title: 'Ristorante Lumen', peekHeight: 196, ...options } });
const cityPage = '<img class="property-map__photo" src="https://picsum.photos/id/1067/840/600" alt="" width="420" height="300">';
const place = () => `<p class="property-sheet__text">Italian · 400 m · Open until 23:00</p><div class="property-map__actions">${m('button', { variant: 'filled', icon: symbols.schedule }, 'Book')}${m('button', { variant: 'tonal', icon: symbols.share }, 'Share')}</div>`
  + '<p class="property-sheet__text property-sheet__more">Hand-made pasta, a terrace over the river, and a wine list from small Italian growers.</p>';
const bottomOf = (attrs: Attributes, modal = false) => screen(`${cityPage}${modal ? scrim : ''}` + m('bottom-sheet', { open: true, 'data-playground-surface': 'attribute', headline: 'Ristorante Lumen', 'peek-height': 196, ...attrs }, place()), 'sheet property-screen--bottom');
// Bottom sheet content, as M3's figures: actions as a list with icons, or as a grid, a divider between kinds.
// Bottom sheet content as M3's figures, in material's components (the owner, 2026-11-28: always use material
// components when possible; FLO-1740): actions as a list with leading icons, or as clickable cards in a grid;
// people as clickable cards; dividers as m-divider.
const sheetRows = (rows: [string, string][]) => m('list', { 'aria-label': 'Actions', selection: 'none', class: 'property-sheet-list' },
  rows.map(([label, icon]) => m('list-item', { headline: label, 'leading-icon': icon })).join(''));
const sheetGrid = (cells: [string, string][]) => `<div class="property-sheet-grid" role="group" aria-label="Actions">${cells.map(([label, icon]) => m('card', { clickable: true, variant: 'filled', 'aria-label': label, class: 'property-sheet-tile' }, `${icon}<span>${label}</span>`)).join('')}</div>`;
const sheetDivider = () => m('divider', { class: 'property-sheet-divider' });
const people = [['Ada Vale', 64], ['Sam Holt', 91], ['Lee Chen', 177], ['Rosa Diaz', 338], ['Tom Reyes', 1005]] as const;
const phoneSheet = (photo: string, alt: string, content: string, handle = true) => `<div class="property-welcome property-welcome--sheet"><div class="property-bottom"><img src="${photo}" alt="${alt}" width="420" height="260">`
  + m('bottom-sheet', { open: true, 'data-playground-surface': 'attribute', expanded: true, 'aria-label': alt, ...(handle ? {} : { 'no-drag-handle': true }) }, content)
  + '<div class="property-phone__home" aria-hidden="true"><span></span></div></div></div>';
// A phone's bottom sheet without its phone: the layout draws the frame (data/overview/bottom-sheet.json).
const sheetOnPhoto = (photo: string, alt: string, content: string, options: Record<string, unknown>) => `<div class="property-bottom"><img src="${photo}" alt="${alt}" width="420" height="260">${sheetElement('bottom-sheet', options, content)}</div>`;
const musicContent = m('list', { 'aria-label': 'Album', selection: 'none', class: 'property-sheet-list' },
  m('list-item', { headline: 'Sunday morning', 'supporting-text': 'Various artists', 'leading-image': 'https://picsum.photos/id/160/112/112' })) + sheetDivider()
  + sheetRows([['Add to playlist…', symbols.playlistAdd], ['Go to album', symbols.album], ['Go to artist', symbols.personSearch], ['Sleep timer', symbols.bedtime]]);
const photosContent = () => sheetGrid([['Share', symbols.share], ['Add to', symbols.add], ['Trash', symbols.delete], ['Archive', symbols.archive]])
  + `${sheetDivider()}<p class="property-sheet-label">Send</p><div class="property-sheet-people" role="group" aria-label="Send to">${people.map(([name, id]) => m('card', { clickable: true, variant: 'filled', 'aria-label': `Send to ${name}`, class: 'property-sheet-tile property-sheet-person' }, `<img src="https://picsum.photos/id/${id}/96/96" alt="" width="48" height="48"><span>${name.split(' ')[0]}</span>`)).join('')}</div>`;
// Sheets in property blocks (components/playground): each closes as itself (its close button, its scrim,
// Escape), and the block's button opens it again.

// Menus, each open in a block of its own under its button (components/playground): a catalog surface per
// value (src/client/catalog/menu.ts), since <m-menu> opens in the top layer, one at a time. Its button opens
// and closes it; its code comes from the same values (src/shared/content/menu-properties.ts).
const menuOf = (suffix: string, label: string, name: string) => {
  const { config = {}, entries, selected, trigger = 'button', submenu } = MENU_PROPERTIES[suffix]!;
  const scene: MenuScene = { kind: trigger, selected, submenu };
  // The code holds the menu and what opens it, as the figure: a button, a FAB, or the split button whose menu it is.
  const options = trigger === 'split' ? { ...MENU_SPLIT, items: entries } : { trigger: MENU_TRIGGERS[trigger], ...config, items: entries };
  const markup = `<div class="property-menu">${figureOf('menu', options, { ...scene })}</div>`;
  if (trigger === 'split') return { label, name, markup, slug: 'split-button', config: options };
  // The selected item: the factory's only (FLO-1769: m-menu-item has no selected attribute).
  return { label, name, markup, after: selected ? `menu.setSelected('${selected}');\n` : undefined, config: options };
};

// Search: the bar, and its view open with suggestions, as M3's figures; a mail app's search at a glance.
const avatarImg = '<img src="https://picsum.photos/id/64/80/80" alt="" width="30" height="30">';
// Snackbar: each figure the real snackbar, in place at a phone's width (src/client/catalog/snackbar.ts), in a
// property block: its action or close button closes it, the block's button shows it again. A message alone has
// nothing that closes it, so no button to show it again.
const snack = (config: Record<string, unknown>) => `<div class="property-snackbar">${figureOf('snackbar', config)}</div>`;

// An add-on's Overview follows a component's (the owner, 2026-11-27): ./addon-properties.ts.

// ─── Playgrounds from JSON (data/overview/<slug>.json, components/playground/schema.ts) ─────────────────
// A page's playgrounds are data: each group a property, each value its content (a named template, below), its
// layout (components/playground/layouts.ts, the frame drawn around the content) and its config, from which its
// code comes. A template makes the markup, and may give the config and the vanilla code it implies.
type Made = { markup: string; config?: Record<string, unknown>; vanilla?: string; slug?: string; after?: string; items?: { label: string; config: Record<string, unknown>; slug?: string }[] };
/** An icon named in the JSON (`"icon": "edit"`) is its symbol's markup. */
const withIcons = (options: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(options).map(([key, value]) =>
  [key, (/icon(AtMin)?$/i.test(key) || key === 'avatar') && typeof value === 'string' ? symbols[value as keyof typeof symbols] ?? value : Array.isArray(value) ? value.map(item => item && typeof item === 'object' ? withIcons(item as Record<string, unknown>) : item as unknown)
    : key === 'content' && options.type === 'icon' ? symbols[value as keyof typeof symbols] : value && typeof value === 'object' ? withIcons(value as Record<string, unknown>) : value]));
/** The code's icon constants (`editIcon`), as their markup. */
const iconConstants = new Map(Object.values(symbols).map(svg => [`${(symbolFile(svg) ?? '').replace(/[-_]([a-z0-9])/g, (_, c: string) => c.toUpperCase())}Icon`, svg]));
/**
 * A component's options in the JSON, as its config and its element: the Web Components code's own element (so the
 * figure is what the code shows), with what its script sets as attributes. Indeterminate, a property no attribute
 * carries, waits for the catalog's module (data-indeterminate).
 */
const elementOf = (slug: string, settings: Record<string, unknown>): { markup: string; config: Record<string, unknown> } => {
  const { template: _, id: __, scene: ___, ...options } = settings;
  const config = withIcons(options);
  const [element, script = ''] = exampleCode({ slug, config, handlers: [], actions: [] }).code.html!.split('<script type="module">');
  let markup = element!.trim();
  const add = (selector: string | undefined, attribute: string) => {
    // One named by its id (a tooltip's trigger): its tag, from the code.
    if (selector?.startsWith('#')) selector = `${new RegExp(`<([a-z-]+)(?=[^>]* id="${selector.slice(1)}")`).exec(markup)?.[1] ?? selector}[id="${selector.slice(1)}"]`;
    const match = selector ? /^([a-z-]+)((?:\[[\w-]+="[^"]*"\])*)(?::nth-of-type\((\d+)\))?$/.exec(selector) : null;
    if (selector && !match) throw new Error(`${slug}: no place for ${attribute.slice(0, 30)} (${selector})`);
    const tag = match ? new RegExp(`<${match[1]}(?=[\\s>])${[...match[2]!.matchAll(/\[([^\]]+)\]/g)].map(([, part]) => `(?=[^>]* ${part!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`).join('')}`) : new RegExp(`<m-${slug}(?=[\\s>])`);
    if (!tag.test(markup)) throw new Error(`${slug}: ${selector ?? 'its element'} is not in its code`);
    let nth = Number(match?.[3] ?? 1);
    markup = markup.replace(new RegExp(tag, 'g'), open => --nth === 0 ? `${open} ${attribute}` : open);
  };
  for (const line of script.split('\n')) {
    const set = /^\s*\w+(?:\.querySelector\('([^']+)'\))?\.setAttribute\('([\w-]+)', (\w+)\);/.exec(line);
    if (set) add(set[1], `${set[2]}="${escape(iconConstants.get(set[3]!) ?? '')}"`);
    if (/^\s*\w+\.indeterminate = true;/.test(line)) add(undefined, 'data-indeterminate');
  }
  return { config, markup };
};
const dividedRow = (headline: string, supporting: string, icon: keyof typeof symbols) => m('list', { 'aria-label': headline }, m('list-item', { headline, 'supporting-text': supporting, 'leading-icon': symbols[icon] }));
const summaryRows = (rows: [string, string][]) => m('list', { 'aria-label': 'Summary' }, rows.map(([headline, price]) => m('list-item', { headline, 'trailing-text': price })).join(''));
const searchElement = (slug: string, settings: Record<string, unknown>) => elementOf(slug, { placeholder: 'Search mail', ariaLabel: 'Search mail', suggestions: ['Invoice from Lumen', 'Ada Vale', 'Trip to Lisbon'].map(text => ({ text, icon: 'schedule', group: 'Recent' })),
  ...settings, ...(settings.avatar ? { avatar: avatarImg, avatarLabel: 'Ada Vale\'s account' } : {}) });
type ElementItem = Record<string, unknown> & { id: string };
const elementsOf = (slug: string, settings: Record<string, unknown>) => (settings.elements as ElementItem[]).map(item => ({ label: item.id, slug, ...elementOf(slug, item) }));
// A clock's alarm settings, dimmed behind the dialog that changes the alarm's sound. The screen follows M3's
// layout, read on 2026-11-28: a small top app bar with a back button and its headline
// (https://m3.material.io/components/app-bars/specs), two-line list items with a leading icon, 16dp at the
// start and 24dp at the end, no dividers (https://m3.material.io/components/lists/specs), and a switch for a
// setting that applies at once (https://m3.material.io/components/switch/guidelines). Heights are Compose's:
// a 64dp small app bar, a 72dp two-line item.
const alarmScreen = (config: Record<string, unknown>) => `<div class="property-device property-device--dialog"><div class="property-device__screen property-dialog-screen">${statusBar}`
      + `<div class="alarm-bar"><span class="alarm-bar__back" aria-hidden="true">${symbols.arrowBack}</span><h3>Alarm</h3></div>`
      + '<ul class="alarm-list">'
      + `<li><span class="alarm-list__icon" aria-hidden="true">${symbols.schedule}</span><span class="alarm-list__text"><strong>Time</strong><span>7:00 AM</span></span></li>`
      + `<li><span class="alarm-list__icon" aria-hidden="true">${symbols.calendarToday}</span><span class="alarm-list__text"><strong>Repeat</strong><span>Weekdays</span></span></li>`
      // The row reopens the dialog once it is closed (src/client/catalog/dialog.ts), and shows the sound OK chose.
      + `<li><button type="button" class="alarm-list__row property-dialog-screen__open" aria-haspopup="dialog"><span class="alarm-list__icon" aria-hidden="true">${symbols.musicNote}</span><span class="alarm-list__text"><strong>Alarm sound</strong><span data-alarm-sound>None</span></span></button></li>`
      + `<li><span class="alarm-list__icon" aria-hidden="true">${symbols.snooze}</span><span class="alarm-list__text"><strong>Snooze</strong><span>10 minutes</span></span>${m('switch', { checked: true, 'aria-label': 'Snooze' })}</li>`
      // The dialog's own overlay is the scrim, so it fades in and out with material's transitions.
      + `</ul>${figureOf('dialog', config, { in: 'alarm' })}</div></div>`;
// The full-screen dialog's screen: the clock's alarms, and the FAB that opens a new one.
const alarmsScreen = (config: Record<string, unknown>) => `<div class="property-device property-device--dialog"><div class="property-device__screen property-dialog-screen property-dialog-screen--full">${statusBar}`
      + '<div class="alarm-bar alarm-bar--top"><h3>Alarms</h3></div>'
      + '<ul class="alarm-list">'
      + `<li><span class="alarm-list__icon" aria-hidden="true">${symbols.alarm}</span><span class="alarm-list__text"><strong>7:00 AM</strong><span>Weekdays</span></span>${m('switch', { checked: true, 'aria-label': '7:00 AM' })}</li>`
      + `<li><span class="alarm-list__icon" aria-hidden="true">${symbols.alarm}</span><span class="alarm-list__text"><strong>9:30 AM</strong><span>Weekends</span></span>${m('switch', { 'aria-label': '9:30 AM' })}</li>`
      + `</ul>${m('fab', { icon: symbols.add, 'aria-label': 'New alarm', 'aria-haspopup': 'dialog', class: 'alarm-fab property-dialog-screen__open' })}`
      + `${figureOf('dialog', config, { in: 'alarm' })}</div></div>`;
/** A sheet as its code writes it, around the figure's own content. The block follows its open attribute (components/playground). */
const sheetElement = (slug: string, options: Record<string, unknown>, content: string) => {
  const open = /^<m-[^>]*>/.exec(elementOf(slug, { ...options, content: '<p></p>' }).markup)![0];
  return `${open.slice(0, -1)} data-playground-surface="attribute">${content}</m-${slug}>`;
};
/** A template: what it shows, from its settings and the value's options, which the code is written from too. */
// The scaffold's screens. M3's scaffold (https://m3.material.io/foundations/layout/scaffold/overview, read 2026-12-06):
// "The layout scaffold structures every piece of an adaptive layout into bars, rails, and panes"; its panes
// (https://m3.material.io/foundations/layout/scaffold/panes, read 2026-12-06) are "Fixed: Width doesn't change based on
// available space" or "Flexible", and its canonical layouts (https://m3.material.io/foundations/layout/canonical-layouts/overview,
// read 2026-12-06) are feed, list-detail and supporting pane. As M3's figures draw them, the window is the surface
// container, the status bar and the rail sit on it, and each pane is a rounded surface of its own. Each screen is
// material's <m-scaffold>, drawn on the server, in a device as wide as its breakpoint: the scaffold reads its own width,
// so the phone shows one pane and the tablet two. In list-detail a message chosen opens (src/client/catalog/scaffold.ts).
type ScaffoldScreen = { device?: 'phone' | 'foldable' | 'tablet'; layout?: 'list-detail' | 'supporting-pane' | 'feed'; top?: boolean; bottom?: boolean; leading?: boolean; pane?: string; near?: boolean; small?: boolean; expanded?: boolean };
const SCAFFOLD_MAIL = [
  { from: 'Ali Connors', subject: 'Brunch this weekend?', time: '10:12', body: ['Are you free on Saturday? There is a new place by the river, and they keep a table for us until noon.', 'Sam and Ada are in. Bring the camera: the light on the water is lovely in the morning.'] },
  { from: 'Trevor Hansen', subject: 'Summer BBQ', time: '9:40', body: ['We are planning the BBQ for the last Sunday of June, in the garden as last year.', 'Could you bring the long table? I will sort out the grill and the drinks.'] },
  { from: 'Sandra Adams', subject: 'The photos from Lisbon', time: 'Yesterday', body: ['Here they are at last: the trams, the castle and that sunset in Alfama.', 'The album is shared with all four of us, so add yours when you can.'] },
  { from: 'Britta Holt', subject: 'Recipe to try', time: 'Mon', body: ['The lemon cake from Sunday: two eggs, a cup of yoghurt, and the zest of three lemons.', 'Forty minutes in the oven, and let it cool before the glaze.'] },
  { from: 'Jennifer Ray', subject: 'Birthday gift', time: 'Sun', body: ['Shall we all chip in for the record player Sam keeps looking at?', 'I can order it this week if everyone is in.'] },
  { from: 'Ian Rowe', subject: 'The train tickets', time: 'Sat', body: ['Booked: the 8:15 on Friday, coach C, seats 41 to 44.', 'The tickets are in the app, and I printed a copy just in case.'] },
  { from: 'Lena Park', subject: 'Book club on Thursday', time: 'Fri', body: ['We meet at mine at seven. Finish the last three chapters if you can.', 'I will make soup; bring something sweet.'] },
];
const SCAFFOLD_PLACES = [['inbox', 'Mail', symbols.inbox], ['chat', 'Chat', symbols.chatBubble], ['meet', 'Meet', symbols.videocam]] as const;
const SCAFFOLD_TRAVEL = [['inbox', 'Explore', symbols.explore], ['saved', 'Saved', symbols.bookmark], ['photos', 'Photos', symbols.image], ['albums', 'Albums', symbols.photoLibrary]] as const;
const SCAFFOLD_FEED = [['City lights', 'The skyline at dusk', 1067], ['The castle', 'On its hill above the forest', 1040], ['The valley', 'Pines along the river', 1043], ['First snow', 'A winter morning', 1036], ['The falls', 'A walk to the waterfall', 1039], ['High ground', 'Above the clouds', 1018], ['The river', 'Through the gorge', 1015]] as const;
const SCAFFOLD_COMMENTS = [['Lily MacDonald', 'now', 'Thanks for the plan. Could we add Sintra on day two?'], ['Ziad Aouad', '23 minutes ago', 'The castle opens at nine: early is best, before the queues.'], ['Ada Vale', '1 hour ago', 'I booked the fado table for Saturday at eight.']] as const;
const scaffoldMessage = (message: typeof SCAFFOLD_MAIL[number], at: number, back: boolean) => `<article class="scaffold-mail" data-message="${at}"${at ? ' hidden' : ''}>`
  + `<div class="scaffold-mail__bar">${back ? m('icon-button', { icon: symbols.arrowBack, 'aria-label': 'Back to the inbox', 'data-scaffold-back': '' }) : ''}<span></span>`
  + `${m('icon-button', { icon: symbols.archive, 'aria-label': 'Archive' })}${m('icon-button', { icon: symbols.delete, 'aria-label': 'Delete' })}${m('icon-button', { icon: symbols.moreVert, 'aria-label': 'More' })}</div>`
  + `<h3>${escape(message.subject)}</h3><div class="scaffold-mail__from"><span class="scaffold-avatar" aria-hidden="true">${message.from.charAt(0)}</span><p><strong>${escape(message.from)}</strong><span>to me · ${escape(message.time)}</span></p></div>`
  + message.body.map(line => `<p>${escape(line)}</p>`).join('')
  + `<div class="scaffold-mail__actions">${m('button', { variant: 'tonal', icon: symbols.reply }, 'Reply')}${m('button', { variant: 'outlined', icon: symbols.share }, 'Forward')}</div></article>`;
const scaffoldPanes = (layout: NonNullable<ScaffoldScreen['layout']>, back: boolean): string => {
  if (layout === 'feed') return `<div slot="feed" class="scaffold-pane scaffold-feed">${SCAFFOLD_FEED.map(([city, line, photo]) => m('card', { variant: 'filled' },
    `<img src="https://picsum.photos/id/${photo}/480/300" alt="" width="480" height="300" loading="lazy"><p class="scaffold-feed__name">${escape(city)}</p><p class="scaffold-feed__line">${escape(line)}</p>`)).join('')}</div>`;
  if (layout === 'supporting-pane') return '<article slot="main" class="scaffold-pane scaffold-doc"><h3>Three days in Lisbon</h3><p class="scaffold-doc__meta">Shared with 3 people · Edited 10 minutes ago</p>'
    + '<h4>Day one: Baixa and Alfama</h4><p>The 28 tram climbs from Martim Moniz to the castle. Walk down through Alfama in the late afternoon, and stay for fado: the small houses keep a few tables for those who come early.</p>'
    + '<h4>Day two: Belém</h4><p>The monastery opens at ten. Take the train along the river, and leave the tower and the custard tarts for the afternoon, when the queues are shorter.</p>'
    + '<h4>Day three: Sintra</h4><p>An early train from Rossio, forty minutes. The palace gardens are best before noon.</p></article>'
    + `<aside slot="supporting" class="scaffold-pane scaffold-comments"><div class="scaffold-comments__head"><h4>Comments</h4>${m('icon-button', { icon: symbols.close, 'aria-label': 'Close comments' })}</div>`
    + SCAFFOLD_COMMENTS.map(([who, when, said]) => `<div class="scaffold-comment"><div class="scaffold-mail__from"><span class="scaffold-avatar" aria-hidden="true">${who.charAt(0)}</span><p><strong>${escape(who)}</strong><span>${escape(when)}</span></p></div><p>${escape(said)}</p></div>`).join('')
    + '</aside>';
  return `<div slot="list" class="scaffold-pane scaffold-inbox">${m('list', { 'aria-label': 'Inbox', selection: 'single', value: '0' }, SCAFFOLD_MAIL.map((message, at) => m('list-item', { value: String(at), headline: message.from, 'supporting-text': message.subject, 'trailing-text': message.time, 'leading-avatar': message.from.charAt(0) })).join(''))}</div>`
    + `<div slot="detail" class="scaffold-pane scaffold-detail">${SCAFFOLD_MAIL.map((message, at) => scaffoldMessage(message, at, back)).join('')}</div>`;
};
const scaffoldScreen = (settings: ScaffoldScreen): Made => {
  const { device = 'tablet', layout = 'list-detail', top, bottom, leading, pane, near, small, expanded } = settings;
  // A feed is a travel app's: its own destinations; the bar holds three, an expanded rail all four.
  const places = layout === 'feed' ? SCAFFOLD_TRAVEL : SCAFFOLD_PLACES;
  const labels: Record<string, Record<string, string>> = { 'list-detail': { 'list-label': 'Inbox', 'detail-label': 'Message' }, 'supporting-pane': { 'main-label': 'Three days in Lisbon', 'supporting-label': 'Comments' }, feed: { 'feed-label': 'Places' } };
  const title = layout === 'feed' ? 'Places' : layout === 'supporting-pane' ? 'Trip plans' : 'Inbox';
  const regions = (top ? m('app-bar', { slot: 'top', headline: title, 'no-scroll': true }, m('icon-button', { slot: 'trailing', icon: symbols.search, 'aria-label': 'Search' })) : '')
    + (bottom ? m('navigation-bar', { slot: 'bottom', value: 'inbox', 'aria-label': 'Main' }, places.slice(0, 3).map(([value, label, icon]) => m('navigation-bar-item', { value, icon }, label)).join('')) : '')
    + (leading ? m('navigation-rail', { slot: 'leading', value: 'inbox', 'aria-label': 'Main', ...(expanded ? { expanded: true, 'expanded-width': 220 } : { 'no-toggle': true }) },
      (expanded ? m('extended-fab', { slot: 'header', icon: symbols.add, size: 'medium', variant: 'tertiary' }, layout === 'feed' ? 'New trip' : 'Compose') : m('fab', { slot: 'header', icon: symbols.edit, 'aria-label': 'Compose', size: 'medium', variant: 'tertiary' })) + places.map(([value, label, icon]) => m('navigation-rail-item', { value, icon }, label)).join('')) : '');
  const scaffold = renderScaffold({ layout, ...labels[layout], ...(pane ? { pane } : {}) }, regions + scaffoldPanes(layout, device !== 'tablet'));
  const names = layout === 'feed' ? ['feed'] : layout === 'supporting-pane' ? ['main', 'supporting'] : ['list', 'detail'];
  const vanilla = "import { createScaffold } from 'material/components/scaffold';\nimport 'material/styles/base';\nimport 'material/styles/scaffold';\n\n"
    + names.map(name => `const ${name} = document.createElement('div');\n`).join('')
    + `\nconst scaffold = createScaffold({\n  layout: '${layout}',\n  panes: { ${names.join(', ')} },\n  labels: { ${names.map(name => `${name}: '${labels[layout]![`${name}-label`]}'`).join(', ')} },\n`
    + (top ? '  top: appBar.element,\n' : '') + (bottom ? '  bottom: navigationBar.element,\n' : '') + (leading ? '  leading: navigationRail.element,\n' : '')
    + (pane ? `  pane: '${pane}',\n` : '') + '});\ndocument.body.append(scaffold.element);\n'
    + (layout === 'list-detail' ? "\n// A message chosen opens: beside the list when both fit, in its place when one does.\n// scaffold.show('detail');  ·  Back: scaffold.dismiss();\n" : '');
  const camelLabels = Object.fromEntries(Object.entries(labels[layout]!).map(([name, value]) => [name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), value]));
  return { config: { layout, ...camelLabels, ...(pane ? { pane } : {}) }, markup: `<div class="property-device property-device--scaffold property-device--${device}${near ? ' property-device--near' : ''}${small ? ' property-device--small' : ''}"><div class="property-device__screen scaffold-screen">${statusBar}${scaffold}</div></div>`, vanilla };
};
const TEMPLATES: Record<string, (slug: string, settings: Record<string, unknown>, options: Record<string, unknown>, layout?: PlaygroundLayout) => Made> = {
  // The component as it is, its options the settings: one, or several in a row.
  element: (slug, settings) => elementOf(slug, settings),
  // A live <m-scroll-field> element for the Scroll fields Accessibility tab figures.
  'scroll-field': (_slug, settings) => {
    const { template: _, ...options } = settings;
    const attrs: Record<string, string | number | boolean | undefined> = {};
    for (const [k, v] of Object.entries(options)) {
      if (v === undefined || v === false) continue;
      if (k === 'values' && Array.isArray(v)) attrs.values = JSON.stringify(v);
      else if (k === 'ariaLabel') attrs['aria-label'] = String(v);
      else if (k === 'inputMode') attrs['input-mode'] = String(v);
      else attrs[k] = v as string | number | boolean;
    }
    return { config: options, markup: m('scroll-field', attrs) };
  },
  // A real overlay, closed, and the button that opens it (src/client/catalog/opener.ts).
  opener: (slug, { opener, ...settings }) => {
    const { markup, config } = elementOf(slug, settings);
    if (slug === 'menu') {
      const trigger = { text: String(opener), variant: 'tonal' };
      const button = m('button', { variant: trigger.variant }, escape(trigger.text));
      return { config: { ...config, trigger }, markup: `<div data-opener="${slug}">${button}${markup}</div>` };
    }
    return { config, markup: `<div data-opener="${slug}">${m('button', { variant: 'tonal', 'data-catalog-open': slug }, String(opener))}${markup}</div>` };
  },
  // A carousel in its strip, or a phone's screen: the code's own element, its photos the layout's (carousel-photos.ts).
  carousel: (slug, settings) => {
    // `count` photos at most: the Accessibility page's five.
    const { layout, photos, count, ...options } = settings as { layout: CarouselVariant; photos?: number[]; count?: number };
    const { markup, config } = elementOf(slug, { ...options, ...(layout === 'multi-browse' ? {} : { variant: layout }), ariaLabel: 'Places to explore',
      slides: overviewPhotos(layout, photos).slice(0, count).map(photo => ({ image: carouselPhotoUrl(layout, photo.id), alt: `${photo.title}, ${photo.location}`, title: photo.title, description: photo.location })) });
    const strip = markup.replace(/ style="[^"]*"/, '');
    return { config, markup: layout === 'full-screen' ? `<div class="property-device"><div class="property-device__screen">${strip}</div></div>` : `<div class="property-carousel${layout === 'uncontained' ? ' property-carousel--bleed' : ''}">${strip}</div>` };
  },
  // A maps app's saved places (as M3's carousel figure): a carousel of photos over the visitor's lists, each a material
  // list row with its icon and a menu.
  'carousel-lists': (slug, settings, _options, layout) => {
    const { title, rows, ...options } = settings as { title: string; rows: string[][] };
    const icon = (name: string) => symbols[name as keyof typeof symbols];
    const items = rows.flatMap(([headline, supporting, symbol], at) => [
      ...(at ? [m('list-item', { kind: 'divider' })] : []),
      m('list-item', { headline: headline!, 'supporting-text': supporting!, 'leading-icon': icon(symbol!), 'trailing-icon': symbols.moreVert }),
    ]).join('');
    return carouselScreen(slug, options, {
      markup: `<h3>${escape(title)}</h3>${m('list', { 'aria-label': title, selection: 'none' }, items)}`,
      imports: ['createList'], parts: ['heading', 'lists.element'],
      code: `
const heading = document.createElement('h2');
heading.textContent = ${quoted(title)};

// The visitor's lists, a line between each, an icon leading and a menu trailing.
const lists = createList({
  ariaLabel: ${quoted(title)},
  items: [
${rows.map(([headline, supporting, symbol], at) => `${at ? "    { kind: 'divider' },\n" : ''}    { headline: ${quoted(headline!)}, supportingText: ${quoted(supporting!)}, leading: { type: 'icon', content: '${icon(symbol!)}' }, trailing: { type: 'icon', content: '${symbols.moreVert}' } },`).join('\n')}
  ],
});
`,
    }, layout);
  },
  // Places at a glance (as M3's hero carousel figure): the carousel, and a text button under it to show them all.
  'carousel-show-all': (slug, settings, _options, layout) => {
    const { action, ...options } = settings as { action: string };
    return carouselScreen(slug, options, {
      markup: `<div class="property-app__actions">${m('button', { variant: 'text' }, escape(action))}</div>`,
      imports: ['createButton'], parts: ['showAll.element'],
      code: `
const showAll = createButton({ text: ${quoted(action)}, variant: 'text' });
`,
    }, layout);
  },
  // An app's list, filling its screen.
  'list-screen': (slug, settings) => { const { markup, config } = elementOf(slug, settings); return { config, markup: `<div class="property-app">${markup}</div>` }; },
  // Tasks to tick (src/client/catalog/list.ts).
  tasks: (slug, settings) => { const { markup, config } = elementOf(slug, settings); return { config, markup: `<div class="property-tasks"><h3>${escape(String(settings.scene))}</h3>${markup}</div>` }; },
  // A divider between two rows; or, vertical, between a row's actions.
  between: (slug, settings) => { const { markup, config } = elementOf(slug, settings); return { config, markup: settings.orientation === 'vertical'
    ? `<div class="property-divider property-divider--row">${([['bold', 'Bold'], ['italic', 'Italic']] as const).map(([icon, label]) => m('icon-button', { icon: symbols[icon], 'aria-label': label })).join('')}${markup}${([['link', 'Link'], ['image', 'Image']] as const).map(([icon, label]) => m('icon-button', { icon: symbols[icon], 'aria-label': label })).join('')}</div>`
    : `<div class="property-divider">${dividedRow('Wi-Fi', 'Home network', 'wifi')}${markup}${dividedRow('Bluetooth', 'Off', 'bluetooth')}</div>` }; },
  // An order's summary: what it adds up to, under a line.
  'order-summary': (slug, settings) => { const items = elementsOf(slug, settings); return { items, markup: `<div class="property-card property-card--form" data-playground-set>${m('card', { variant: 'outlined', headline: 'Order 2041', subhead: 'Arrives tomorrow' },
    `<div class="property-summary">${summaryRows([['Guji, whole beans', '€28'], ['Paper filters', '€6']])}${items[0]!.markup}${summaryRows([['Delivery', '€9']])}${items[1]!.markup}${summaryRows([['Total', '€43']])}</div>`)}</div>` }; },
  // A phone's settings in two groups: insets within each, a full line between them.
  'divided-settings': (slug, settings) => { const items = elementsOf(slug, settings), [inset, full] = items.map(item => item.markup); return { items, markup: `<div class="property-scene property-scene--divided" data-playground-set>${dividedRow('Wi-Fi', 'Home network', 'wifi')}${inset}${dividedRow('Bluetooth', 'Off', 'bluetooth')}${full}${dividedRow('Bedtime mode', 'From 22:00', 'bedtime')}</div>` }; },
  // An app's destinations and their lists, the current one shown (src/client/catalog/glance.ts): a bar under them, a
  // rail or a drawer beside them, tabs over them.
  places: (slug, settings) => {
    const { lists, frame, title, ...options } = settings as { lists: Record<string, string[][]>; frame: 'bar' | 'side' | 'tabs'; title?: string };
    const { markup, config } = elementOf(slug, options);
    const shown = Object.entries(lists).map(([place, rows], at) => m('list', { 'aria-label': place, selection: 'none', 'data-for': place, ...(at ? { hidden: true } : {}) },
      rows.map(([headline, supporting, trailing]) => m('list-item', { headline: headline!, 'supporting-text': supporting!, ...(trailing ? { 'trailing-text': trailing } : {}) })).join(''))).join('');
    const content = `<div class="property-app__lists">${shown}</div>`;
    // Over a bar: material's scaffold holds the screen (the owner, 2026-11-30: for small pieces of UI too), drawn on the server.
    if (frame === 'bar') return { config, markup: `<div class="property-app property-app--scaffold" data-places>${renderScaffold({ layout: 'single-pane' }, `<div slot="main">${shown}</div>${markup.replace('<m-navigation-bar', '<m-navigation-bar slot="bottom"')}`)}</div>` };
    return { config, markup: `<div class="property-app property-app--${frame}" data-places>${frame === 'side' ? markup + content : m('app-bar', { headline: title!, 'no-scroll': true }, m('icon-button', { slot: 'leading', icon: symbols.arrowBack, 'aria-label': 'Back' })) + markup + content}</div>` };
  },
  // A music app's downloads, as M3's segmented button figure: a title, the choice of what to show, and the list.
  // A phone's data usage, overall or today (as M3's figure): the amount used and its share of the limit, then the
  // apps that used it; choosing Overall or Daily shows that period's (src/client/catalog/glance.ts).
  'data-usage': (slug, settings) => {
    type Period = { used: string; unit: string; of: string; value: number; apps: string[][] };
    const { title, periods, ...options } = settings as { title: string; periods: Record<string, Period>; segments: { value: string; text?: string; selected?: boolean }[]; ariaLabel?: string };
    const { markup, config } = elementOf(slug, options);
    const selected = options.segments.find(segment => segment.selected)?.value;
    const icon = (name: string) => symbols[name as keyof typeof symbols];
    const shown = Object.entries(periods).map(([period, { used, unit, of, value, apps }]) => `<div class="property-usage" data-for="${period}"${period === selected ? '' : ' hidden'}>`
      + `<p class="property-usage__amount"><strong>${escape(used)}</strong> ${escape(unit)}<span>${escape(of)}</span></p>`
      + m('progress', { value, 'aria-label': `${used} ${unit} ${of}` })
      + m('list', { variant: 'segmented', tone: 'surface-container', selection: 'none', 'aria-label': `Apps, ${period}` },
        apps.map(([name, amount, symbol]) => m('list-item', { headline: name!, 'leading-icon': icon(symbol!), 'trailing-text': amount! })).join(''))
      + '</div>').join('');
    const q = (text: string) => `'${text.replace(/'/g, "\\'")}'`;
    const vanilla = nameIcons(`import { createSegmentedButton } from 'material/components/segmented-button';
import { createIconButton, createList, createProgress } from 'material';

const screen = document.createElement('section');
const back = createIconButton({ icon: '${symbols.arrowBack}', ariaLabel: 'Back' });
const title = document.createElement('h1');
title.textContent = ${q(title)};

const period = createSegmentedButton({
  ariaLabel: ${q(String(options.ariaLabel ?? title))},
  segments: [
${options.segments.map(segment => `    { value: ${q(segment.value)}, text: ${q(segment.text ?? segment.value)}${segment.selected ? ', selected: true' : ''} },`).join('\n')}
  ],
});

// Each period: the amount used, its share of the limit, and the apps that used it.
const usage = {
${Object.entries(periods).map(([period, { used, unit, of, value, apps }]) => `  ${period}: {\n    used: ${q(`${used} ${unit}`)}, of: ${q(of)}, value: ${value},\n    apps: [\n${apps.map(([name, amount]) => `      { headline: ${q(name!)}, trailingText: ${q(amount!)} },`).join('\n')}\n    ],\n  },`).join('\n')}
};
const panels = Object.fromEntries(Object.entries(usage).map(([key, { used, of, value, apps }]) => {
  const panel = document.createElement('div');
  const amount = document.createElement('p');
  amount.textContent = \`\${used} \${of}\`;
  const share = createProgress({ value, ariaLabel: \`\${used} \${of}\` });
  const list = createList({
    variant: 'segmented',
    tone: 'surface-container',
    ariaLabel: \`Apps, \${key}\`,
    items: apps.map(({ trailingText, ...app }) => ({ ...app, trailing: { type: 'text', content: trailingText } })),
  });
  panel.append(amount, share.element, list.element);
  return [key, panel];
}));

// The chosen period shows; the other waits hidden.
const show = key => { for (const [name, panel] of Object.entries(panels)) panel.hidden = name !== key; };
period.on('change', ({ value }) => show(value[0]));
show(${q(selected ?? Object.keys(periods)[0]!)});

screen.append(back.element, title, period.element, ...Object.values(panels));
document.body.append(screen);
`);
    return { config, vanilla, markup: `<div class="property-app property-app--usage" data-places>${m('icon-button', { icon: symbols.arrowBack, 'aria-label': 'Back' })}<div class="property-usage__head"><h3>${escape(title)}</h3>${markup}</div>${shown}</div>` };
  },
  downloads: (slug, settings) => {
    // One material list per segment, the selected one shown; choosing another shows its own (src/client/catalog/glance.ts).
    const { title, lists, ...options } = settings as { title: string; lists: Record<string, string[][]>; segments: { value: string; text?: string; selected?: boolean }[]; ariaLabel?: string };
    const { markup, config } = elementOf(slug, options);
    const selected = options.segments.find(segment => segment.selected)?.value;
    const shown = Object.entries(lists).map(([kind, rows]) => m('list', { variant: 'segmented', tone: 'surface-container', selection: 'none', 'aria-label': kind, 'data-for': kind, ...(kind === selected ? {} : { hidden: true }) },
      rows.map(([headline, supporting, image]) => m('list-item', { headline: headline!, 'supporting-text': supporting!, 'leading-image': image!, 'trailing-icon': symbols.playCircle })).join(''))).join('');
    // Its code is the whole screen: the title, the segmented button, a list per choice and the switch between them.
    const q = (text: string) => `'${text.replace(/'/g, "\\'")}'`;
    const vanilla = nameIcons(`import { createSegmentedButton } from 'material/components/segmented-button';
import { createList } from 'material';

const screen = document.createElement('section');
const title = document.createElement('h1');
title.textContent = ${q(title)};

const choice = createSegmentedButton({
  ariaLabel: ${q(String(options.ariaLabel ?? title))},
  segments: [
${options.segments.map(segment => `    { value: ${q(segment.value)}, text: ${q(segment.text ?? segment.value)}${segment.selected ? ', selected: true' : ''} },`).join('\n')}
  ],
});

const downloads = {
${Object.entries(lists).map(([kind, rows]) => `  ${kind}: [\n${rows.map(([headline, supporting, image]) => `    { headline: ${q(headline!)}, supportingText: ${q(supporting!)}, cover: ${q(image!)} },`).join('\n')}\n  ],`).join('\n')}
};

// One segmented list per choice, its covers leading and a play icon trailing.
const cover = src => Object.assign(document.createElement('img'), { src, alt: '' });
const lists = Object.fromEntries(Object.entries(downloads).map(([kind, rows]) => [kind, createList({
  variant: 'segmented',
  tone: 'surface-container',
  ariaLabel: kind,
  items: rows.map(({ cover: src, ...row }) => ({
    ...row,
    leading: { type: 'image', content: cover(src) },
    trailing: { type: 'icon', content: '${symbols.playCircle}' },
  })),
})]));

// The chosen list shows; the others wait hidden.
const show = kind => { for (const [key, list] of Object.entries(lists)) list.element.hidden = key !== kind; };
choice.on('change', ({ value }) => show(value[0]));
show(${q(selected ?? Object.keys(lists)[0]!)});

screen.append(title, choice.element, ...Object.values(lists).map(list => list.element));
document.body.append(screen);
`);
    return { config, vanilla, markup: `<div class="property-app property-app--downloads" data-places><h3>${escape(title)}</h3>${markup}${shown}</div>` };
  },
  // The component in a plain window of a size of its own (`screen`).
  'in-screen': (slug, settings) => { const { markup, config } = elementOf(slug, { ...settings, screen: undefined }); return { config, markup: screen(markup, String(settings.screen)) }; },
  // A message open in a mail app, its actions in a toolbar over it.
  'mail-message': (slug, settings) => { const { markup, config } = elementOf(slug, settings); return { config, markup: `<div class="property-app property-app--mail">${m('list', { 'aria-label': 'From', selection: 'none' }, m('list-item', { headline: 'Ada Vale', 'supporting-text': 'to me', 'trailing-text': '9:24', 'leading-avatar': 'A' }))}<h3>Saturday at the lake</h3><p>The boat is ours from ten until four. I will bring the basil and the good bread, so you only need the towels.</p><p>Shall we meet at the pier?</p>${markup}</div>` }; },
  // A note being written, its formatting in a toolbar under it.
  note: (slug, settings) => { const { markup, config } = elementOf(slug, settings); return { config, markup: `<div class="property-memo"><h3>Packing for the coast</h3><p>Walking shoes, a warm layer for the evenings, and the small tent. Ask Sam about the stove.</p>${markup}</div>` }; },
  // A bar whose destinations carry badges; in a phone, under its messages.
  'badged-bar': (_, settings) => { const { markup, config } = elementOf('navigation-bar', settings); return { config, slug: 'navigation-bar', markup: screen(markup, 'wide') }; },
  'badged-item': (_, settings) => { const { markup, config } = elementOf('navigation-bar', settings); return { config, slug: 'navigation-bar', markup: `<div class="property-badge-item">${screen(markup, 'wide')}</div>` }; },
  'badged-phone': (_, settings) => { const { markup, config } = elementOf('navigation-bar', { ...settings, rows: undefined }); return { config, slug: 'navigation-bar', markup: `<div class="property-app property-app--bar">${m('list', { 'aria-label': 'Chats' }, (settings.rows as string[][]).map(([headline, supporting, time]) => m('list-item', { headline, 'supporting-text': supporting, 'trailing-text': time, 'leading-avatar': headline!.charAt(0) })).join(''))}${markup}</div>` }; },
  // The component in a card, its task: a form to fill, a wait to follow.
  'in-card': (slug, settings) => {
    const card = settings.card as { headline: string; subhead: string; actions: [string, string][] };
    const items = settings.elements ? elementsOf(slug, settings) : null, one = items ? null : elementOf(slug, { ...settings, card: undefined });
    return { ...(items ? { items } : { config: one!.config }), markup: `<div class="property-card property-card--form"${items ? ' data-playground-set' : ''}>${m('card', { variant: 'elevated', headline: card.headline, subhead: card.subhead },
      `<div class="property-form property-form--${slug}">${items ? items.map(item => item.markup).join('') : one!.markup}</div>` + card.actions.map(([variant, text]) => m('button', { slot: 'actions', variant }, text)).join(''))}</div>` };
  },
  // A list refreshing under its indicator.
  refresh: (slug, settings) => { const { markup, config } = elementOf(slug, settings); return { config, markup: `<div class="property-app property-app--refresh">${markup}${m('list', { 'aria-label': 'Tables tonight', selection: 'none' }, [['Ristorante Lumen', 'Italian, 400 m', '19:30'], ['The Old Mill', 'Grill, 1.2 km', '20:00']].map(([headline, supporting, time]) => m('list-item', { headline: headline!, 'supporting-text': supporting!, 'trailing-text': time! })).join(''))}</div>` }; },
  // A search bar; its view open in a phone frame (Style & Layout, backed by M3 Search specs & guidelines
  // read 2026-12-09: https://m3.material.io/components/search/overview, /specs, /guidelines); and over a mail app's list.
  'search-bar': (slug, settings) => { const { markup, config } = searchElement(slug, settings); return { config, markup: `<div class="property-search">${markup}</div>` }; },
  'search-view': (slug, settings) => { const { markup, config } = searchElement(slug, settings); return { config, markup: `<div class="property-search property-search--open">${markup.replace('<m-search', '<m-search data-shown-open')}</div>` }; },
  'search-results': (slug, settings) => {
    const results = (settings.results as { sender: string; subject: string; preview: string; time: string; photo?: number; starred?: boolean }[]) ?? [];
    const variant = settings.variant === 'divided' ? 'divided' : 'contained';
    const viewMode = settings.viewMode === 'docked' ? 'docked' : 'fullscreen';
    const { markup, config } = searchElement(slug, { ...settings, results: undefined });
    const rows = results.map(row => {
      const leadingAvatar = row.photo
        ? `<img src="https://picsum.photos/id/${row.photo}/80/80" alt="" width="40" height="40">`
        : row.sender.charAt(0);
      const item = m('list', { 'aria-label': row.subject, selection: 'none' },
        m('list-item', { overline: row.sender, headline: row.subject, 'supporting-text': row.preview, 'leading-avatar': leadingAvatar, 'trailing-text': row.time }));
      const star = m('icon-button', { variant: 'standard', toggle: true, ...(row.starred ? { selected: true } : {}), icon: symbols.star, 'aria-label': `Star ${row.subject}` });
      return `<div class="property-search-results__row">${item}${star}</div>`;
    }).join('');
    const divider = variant === 'divided' ? m('divider', {}) : '';
    const inner = `<div class="property-search-results__bar">${markup}</div>${divider}<p class="property-search-results__heading">Results</p><div class="property-search-results__list">${rows}</div>`;
    const body = viewMode === 'docked'
      ? `<div class="property-search-frame property-search-frame--docked property-search-frame--${variant}"><div class="property-search-frame__card">${inner}</div></div>`
      : `<div class="property-search-frame property-search-frame--fullscreen property-search-frame--${variant}">${inner}</div>`;
    return { config, markup: body };
  },
  'search-app': (slug, settings) => { const { markup, config } = searchElement(slug, { ...settings, rows: undefined }); return { config, markup: `<div class="property-app property-app--search">${markup}${m('list', { 'aria-label': 'Results', selection: 'none' }, (settings.rows as string[][]).map(([headline, supporting, trailing]) => m('list-item', { headline: headline!, 'supporting-text': supporting!, 'trailing-text': trailing!, 'leading-avatar': headline!.charAt(0) })).join(''))}</div>` }; },
  // A tooltip shown by its button (src/client/catalog/tooltip.ts), alone or at the top of a phone.
  tooltip: (slug, settings) => { const { template: _, ...config } = withIcons(settings); return { config, markup: `<div class="playground__tooltip">${figureOf(slug, config)}</div>` }; },
  'tooltip-corner': (slug, settings) => { const { template: _, ...config } = withIcons(settings); return { config, markup: `<div class="property-corner property-corner--tooltip"><div class="property-corner__screen playground__tooltip-screen">${statusBar}${figureOf(slug, config, { in: 'corner' })}</div></div>` }; },
  // A picker, open in place (src/client/catalog/timepicker.ts, datepicker.ts).
  picker: (slug, { template: _, opener: __, ...options }) => ({ config: { ...options, open: true }, markup: `<md3-catalog-${slug}-figure class="property-picker" config="${escape(JSON.stringify(options))}"></md3-catalog-${slug}-figure>` }),
  // A mail app: a message chosen is archived, the snackbar says so, Undo brings it back (src/client/catalog/snackbar.ts).
  'mail-snackbar': (slug, settings) => { const { template: _, ...config } = settings, row = ([headline, supporting, time]: string[]) => m('list-item', { value: headline!, headline: headline!, 'supporting-text': supporting!, 'trailing-text': time! });
    return { config, markup: `<div class="property-app property-app--snack">${m('list', { 'aria-label': 'Inbox', selection: 'single' }, [['Ali Connors', 'Brunch this weekend?', '10:12'], ['Trevor Hansen', 'The train tickets', 'Thu'], ['Britta Holt', 'Birthday gift', 'Wed']].map(row).join(''))}<template data-archived>${row(['Sandra Adams', 'Summer barbecue', '9:41'])}</template>${figureOf(slug, config)}</div>` }; },
  // A photo saved.
  // The hero frame is 420px wide (phone-bottom) and the source is 840×640, so the slot is
  // half of that. A larger slot makes the 2x candidate an upscale, and that file is the LCP image.
  'photo-snackbar': (slug, settings) => { const { template: _, ...config } = settings; return { config, markup: `<div class="property-app property-app--snack"><img src="https://picsum.photos/id/1080/420/320" alt="Strawberries in a punnet" width="420" height="320">${figureOf(slug, config)}</div>` }; },
  // A clock's alarm settings, the dialog over them.
  'alarm-screen': (_, settings) => { const made = alarmDialog(settings.option as Record<string, unknown>); return { markup: alarmScreen(made.config), ...made }; },
  'new-alarm-screen': () => { const made = newAlarmDialog(); return { markup: alarmsScreen(made.config), ...made }; },
  'scaffold-screen': (_, settings) => scaffoldScreen(settings as ScaffoldScreen),
  // A control at its width.
  field: (slug, settings) => { const { markup, config } = elementOf(slug, settings); return { config, markup: `<div class="property-${slug}${settings.direction === 'horizontal' ? ` property-${slug}--row` : settings.orientation === 'vertical' ? ` property-${slug}--vertical` : ''}">${markup}</div>` }; },
  // What to pack: a list to tick.
  'packing-card': (slug, settings) => { const items = elementsOf(slug, settings); return { items, markup: `<div class="property-card property-card--form" data-playground-set data-count="packed">${m('card', { variant: 'elevated', headline: 'Weekend at the lake', subhead: 'What to pack' },
    `<div class="property-checks">${items.map(item => item.markup).join('')}</div><p class="property-card__label" data-counted>${items.filter(item => item.config.checked).length} of ${items.length} packed</p>`)}</div>` }; },
  // A pizza's toppings under a parent that stands for them (src/client/catalog/checkbox.ts).
  toppings: (slug, settings) => { const items = elementsOf(slug, settings), [parent, ...children] = items.map(item => item.markup); return { items, markup: `<div class="property-scene property-scene--checks" data-playground-set><h3>Toppings</h3><p>Choose any, for a large pizza.</p><div class="property-checks">${parent!.replace('<m-checkbox', '<m-checkbox data-parent')}<div class="property-checks__group">${children.map(child => child.replace('<m-checkbox', '<m-checkbox data-child')).join('')}</div></div></div>` }; },
  // A form or a settings panel under its title; in a card when it names a photo.
  panel: (slug, settings) => { const items = elementsOf(slug, settings), body = items.map(item => item.markup).join(''), action = settings.action ? `<div class="property-scene__actions">${m('button', { variant: 'filled' }, String(settings.action))}</div>` : '';
    return { items, markup: settings.photo
      ? `<div class="property-card property-card--form" data-playground-set>${m('card', { variant: 'elevated', headline: String(settings.scene), subhead: String(settings.subhead) }, `<img slot="media" src="https://picsum.photos/id/${settings.photo}/720/270" width="720" height="270" alt="${escape(String(settings.alt))}"><div class="property-scene--settings">${body}</div>${action}`)}</div>`
      : `<div class="property-scene property-scene--settings" data-playground-set><h3>${escape(String(settings.scene))}</h3>${body}${action}</div>` }; },
  // A message, its people as chips, and quick replies.
  message: (slug, settings) => { const [to, replies] = elementsOf(slug, settings); return { items: [to!, replies!], markup: `<div class="property-card property-card--form" data-playground-set>${m('card', { variant: 'elevated', headline: 'Saturday at the lake' }, `<p class="property-card__label">To</p>${to!.markup}<p class="property-message">Shall we leave at nine? I can drive, and bring the kayak.</p>${replies!.markup}`)}</div>` }; },
  // Restaurants nearby: filters, the list, what to do next.
  restaurants: (slug, settings) => { const [filters, actions] = elementsOf(slug, settings); return { items: [filters!, actions!], markup: `<div class="property-scene property-scene--chips" data-playground-set><h3>Restaurants nearby</h3>${filters!.markup}${m('list', { 'aria-label': 'Restaurants' }, m('list-item', { headline: 'Ristorante Lumen', 'supporting-text': 'Italian · 400 m', 'trailing-text': '4.6' }))}${actions!.markup}</div>` }; },
  // A photo and its adjustments, shown on it as they move (src/client/catalog/slider.ts).
  'photo-editor': (slug, settings) => { const items = elementsOf(slug, settings); const [light, contrast, warmth] = items.map(item => Number(item.config.value)); return { items, markup: `<div class="property-card property-card--editor" data-playground-set>${m('card', { variant: 'elevated' }, `<div class="property-editor"><img src="https://picsum.photos/id/1018/480/480" width="200" height="200" alt="A mountain valley" data-edited style="filter: ${photoFilter(light!, contrast!, warmth!)}"><div class="property-scene--settings">${items.map(item => item.markup).join('')}</div></div>`)}</div>` }; },
  // A cup's size, chosen among three.
  cups: (slug, { template: _, ...settings }) => elementOf(slug, { kind: 'connected', variant: 'tonal', selection: 'single', ariaLabel: 'Cup size',
    buttons: [['8', '8 oz'], ['12', '12 oz'], ['16', '16 oz']].map(([value, text], index) => ({ value, text, ...(index ? {} : { selected: true }) })), ...settings }),
  // Several, one under the other.
  'element-column': (slug, settings) => { const items = elementsOf(slug, settings); return { markup: `<div class="property-column">${items.map(item => item.markup).join('')}</div>`, items }; },
  // A call's controls in a window as wide as their size asks.
  'call-controls': (slug, settings) => { const { markup, config } = elementOf(slug, settings); return { config, markup: `<div class="property-call property-call--${String(settings.size)}">${markup}</div>` }; },
  // An app's list, its action at the end, above it.
  'list-app': (slug, settings) => { const items = elementsOf(slug, settings); return { items, markup: `<div class="property-app" data-playground-set>${m('list', { 'aria-label': String(settings.scene) },
    (settings.rows as string[][]).map(([headline, supporting, icon]) => m('list-item', { headline, 'supporting-text': supporting, ...(icon ? { 'leading-icon': symbols[icon as keyof typeof symbols] } : {}) })).join(''))}${items.map(item => item.markup).join('')}</div>` }; },
  // A trip's photos.
  'album-app': (slug, settings) => { const items = elementsOf(slug, settings); return { items, markup: `<div class="property-app" data-playground-set><div class="property-album">${[['1036', 'Tents in the snow'], ['29', 'Peaks under a blue sky'], ['1018', 'A mountain valley'], ['1015', 'A river between cliffs']].map(([id, alt]) => `<img src="https://picsum.photos/id/${id}/420/300" width="420" height="300" alt="${alt}">`).join('')}</div>${items.map(item => item.markup).join('')}</div>` }; },
  // A photo someone shared, and what to do with it; the last action at the end.
  'photo-post': (slug, settings) => { const items = elementsOf(slug, settings); return { items, markup: `<div class="property-card property-card--post" data-playground-set>${m('card', { variant: 'elevated', headline: 'Base camp', subhead: 'Ada Vale · 2 hours ago' },
    '<img slot="media" src="https://picsum.photos/id/1036/720/360" width="720" height="360" alt="Tents beside a stone wall in a snowy valley">'
    + `<div class="property-card__row">${items.map(item => item.markup).join('')}</div>`)}</div>` }; },
  // A music player: its track, the heart beside it, the seek bar, then its controls (src/client/catalog/player.ts).
  player: (slug, settings) => {
    const items = elementsOf(slug, settings), [like, ...controls] = items;
    const tracks = [{ title: 'One More Time', artist: 'Daft Punk', length: 320, cover: 'https://picsum.photos/id/158/320/320', alt: 'Beams of light over a crowd' },
      { title: 'Around the World', artist: 'Daft Punk', length: 429, cover: 'https://picsum.photos/id/452/320/320', alt: 'A crowd, arms raised, in front of a lit stage' }];
    const track = tracks[0]!;
    return { items, markup: `<div class="property-player" data-playground-set data-tracks="${escape(JSON.stringify(tracks))}">${m('card', { variant: 'elevated' },
      `<div class="property-player__body"><img data-player="cover" src="${track.cover}" width="160" height="160" alt="${track.alt}"><div class="property-player__side">`
      + `<div class="property-player__track"><div><strong data-player="title">${track.title}</strong><span data-player="artist">${track.artist}</span></div>${like!.markup}</div>`
      + `<div class="property-player__seek">${m('slider', { value: 72, min: 0, max: track.length, size: 'XS', 'aria-label': 'Position' })}<div class="property-player__times"><span data-player="time">1:12</span><span data-player="total">5:20</span></div></div>`
      + `<div class="property-player__controls">${controls.map(item => item.markup).join('')}</div></div></div>`)}</div>` };
  },
  // A bag of coffee to buy.
  'product-card': (slug, settings) => { const items = elementsOf(slug, settings); return { items, markup: `<div class="property-card property-card--concert" data-playground-set>${m('card', { variant: 'elevated', headline: 'Guji, whole beans', subhead: '250 g · €14' },
    '<img slot="media" src="https://picsum.photos/id/766/720/360" width="720" height="360" alt="Roasted coffee beans">'
    + `<div class="property-scene__actions">${items.map(item => item.markup).join('')}</div>`)}</div>` }; },
  // A reply, ready to send.
  'reply-card': (slug, settings) => { const items = elementsOf(slug, settings); return { items, markup: `<div class="property-scene" data-playground-set><h3>Reply to Ada</h3><p>Thanks, Saturday works. I will bring the basil.</p><div class="property-scene__actions">${items.map(item => item.markup).join('')}</div></div>` }; },
  // A coffee to order: each choice a group under its name.
  'coffee-card': (slug, settings) => { const items = elementsOf(slug, settings); return { items, markup: `<div class="property-card property-card--order" data-playground-set>${m('card', { variant: 'elevated', headline: 'Filter coffee', subhead: 'Ethiopia, Guji' },
    '<img slot="media" src="https://picsum.photos/id/1060/720/270" width="720" height="270" alt="Water poured from a kettle over a paper filter">'
    + items.map(item => `<p class="property-card__label">${String(item.config.ariaLabel)}</p>${item.markup}`).join(''))}</div>` }; },
  // An app's welcome screen, its first step between accessibility and language (as M3's figure).
  welcome: (slug, settings) => { const { markup, config } = elementOf(slug, settings); return { config, markup: `<div class="property-welcome"><div class="property-welcome__screen"><p class="property-scene__hello">Welcome</p><div class="property-scene__row">${markup}</div><div class="property-phone__home" aria-hidden="true"><span></span></div></div></div>` }; },
  'element-row': (slug, settings) => { const items = elementsOf(slug, settings); return { markup: `<div class="playground__set playground__set--row" data-playground-set>${items.map(item => item.markup).join('')}</div>`, items }; },
  // A concert's card: its photo, and what to do about it, the quieter first.
  'concert-card': (slug, settings) => { const items = elementsOf(slug, settings); return { items, markup: `<div class="property-card property-card--concert" data-playground-set>${m('card', { variant: 'elevated', headline: 'Waterhouse, live', subhead: 'Saturday 12 December, 20:00 · The Old Mill' },
    '<img slot="media" src="https://picsum.photos/id/452/720/360" width="720" height="360" alt="A crowd, arms raised, in front of a lit stage">'
    + items.map(item => item.markup.replace('<m-button', '<m-button slot="actions"')).join(''))}</div>` }; },
  // An order's card: its actions, the quieter first.
  'order-card': (slug, settings) => { const items = elementsOf(slug, settings); return { markup: `<div class="property-scene" data-playground-set><h3>Your order is on its way</h3><p>Order 2041 left the shop at 9:12 and arrives between 11:00 and 11:30.</p><div class="property-scene__actions">${items.map(item => item.markup).join('')}</div></div>`, items }; },
  // The alarm sound dialog, open in place, with the one option that shows the value.
  'alarm-dialog': (slug, settings) => { const made = alarmDialog(settings.option as Record<string, unknown>); return { markup: figureOf(slug, made.config, { sized: settings.sized === true }), ...made }; },
  // The dialog stays open in a figure that documents its parts. The separate keyboard example opens a real modal.
  'open-dialog': (slug, { template: _, opener: __, ...config }) => ({
    config, markup: figureOf(slug, config, { in: 'marks' }),
  }),
  // A menu under its button (src/shared/content/menu-properties.ts).
  menu: (_, settings) => { const { label: _l, name: _n, ...made } = menuOf(String(settings.figure), '', ''); return made; },
  // A snackbar, live in place (src/client/catalog/snackbar.ts).
  snackbar: (_, { template: __, opener: ___, ...config }) => ({ config, markup: snack(config) }),
  // A standard sheet held in a small viewport, so its controls can be measured at their own size.
  'open-sheet': (slug, { template: _, opener: __, ...settings }) => {
    const config = { ...settings, variant: 'standard' };
    const { markup } = elementOf(slug, config);
    return { config, markup: `<div class="marks__sheet">${markup.replace(/^<m-[\w-]+/, '$& open')}</div>` };
  },
  // A shop's lamps, the side sheet its filters.
  'shop-side-sheet': (slug, settings, options) => ({ config: { content: SIDE_SHEET_CODE }, markup: `${shopPage(settings.modal ? '' : String(options.position ?? 'end'))}${settings.modal ? scrim : ''}${sheetElement(slug, options, filters())}` }),
  // An app bar alone, as M3's variants figure; and in a phone over a library, following its scrolling.
  // Each adds its buttons to the code, with their icons (the JSON cannot hold icon markup).
  'app-bar-variant': (_, settings, options) => ({ markup: variantBar(String(settings.type), settings.insetLayout as string | undefined, options.subtitle as string | undefined, options.titleAlign as string | undefined),
    config: { leading: { icon: symbols.arrowBack, ariaLabel: 'Back' }, actions: [{ icon: symbols.search, ariaLabel: 'Search' }, { icon: symbols.heart, ariaLabel: 'Favorite' }] } }),
  'app-bar-phone': (_, settings) => ({ markup: phoneTop(String(settings.type), settings.follow === true, settings.scrolled === true),
    config: { leading: { icon: symbols.menu, ariaLabel: 'Open navigation' }, actions: [{ icon: symbols.heart, ariaLabel: 'Favorite' }] } }),
  // A city's photo, the bottom sheet a restaurant in it. Each sheet's code holds its content (SHEET_CODE), as the
  // figure shows it (the owner, 2026-11-28: the code represents the playground).
  'restaurant-bottom-sheet': (slug, settings, options) => ({ config: { content: SHEET_CODE.restaurant }, markup: `${cityPage}${settings.modal ? scrim : ''}${sheetElement(slug, options, place())}` }),
  // A photo's actions, a list in a sheet without its handle: the bottom sheet's At a glance (as M3's figure).
  'photo-actions-bottom-sheet': (_, __, options) => ({ config: { content: SHEET_CODE.photoActions }, markup: sheetOnPhoto('https://picsum.photos/id/1080/840/520', 'Strawberries in a punnet', sheetRows([['Share', symbols.share], ['Get link', symbols.link], ['Edit name', symbols.edit]]), options) }),
  'music-bottom-sheet': (_, __, options) => ({ config: { content: SHEET_CODE.music }, markup: sheetOnPhoto('https://picsum.photos/id/145/840/520', 'Album art', musicContent, options) }),
  'photos-bottom-sheet': (_, __, options) => ({ config: { content: SHEET_CODE.photos }, markup: sheetOnPhoto('https://picsum.photos/id/1011/840/520', 'Photos', photosContent(), options) }),
};

/** A sheet's content as its code writes it: markup in one root, the figure's text and buttons, no icons. */
const sheetCode = (...parts: string[]) => `<div>${parts.join('')}</div>`;
const codeButtons = (...labels: [string, string][]) => `<div>${labels.map(([variant, text]) => `<m-button variant="${variant}">${text}</m-button>`).join('')}</div>`;
// The same components as the figure (FLO-1740), so an edit finds its place in the preview (edit.ts).
const codeList = (...labels: string[]) => `<m-list>${labels.map(text => `<m-list-item headline="${text}"></m-list-item>`).join('')}</m-list>`;
const codeCards = (...labels: string[]) => `<div>${labels.map(text => `<m-card clickable="" variant="filled"><span>${text}</span></m-card>`).join('')}</div>`;
const codeDivider = '<m-divider></m-divider>';
const SHEET_CODE: Record<string, string> = {
  restaurant: sheetCode('<p>Italian · 400 m · Open until 23:00</p>', codeButtons(['filled', 'Book'], ['tonal', 'Share']), '<p>Hand-made pasta, a terrace over the river, and a wine list from small Italian growers.</p>'),
  photoActions: sheetCode(codeList('Share', 'Get link', 'Edit name')),
  music: sheetCode('<m-list><m-list-item headline="Sunday morning" supporting-text="Various artists"></m-list-item></m-list>', codeDivider, codeList('Add to playlist…', 'Go to album', 'Go to artist', 'Sleep timer')),
  photos: sheetCode(codeCards('Share', 'Add to', 'Trash', 'Archive'), codeDivider, '<p>Send</p>', codeCards(...people.map(([name]) => name.split(' ')[0]!))),
};

// The side sheet's filters, as its code writes them (the owner, 2026-11-28: the code represents the preview).
const SIDE_SHEET_CODE = `<div>${[['Floor lamps', true], ['Table lamps', true], ['Pendants', false], ['Under €100', false]].map(([label, checked]) => `<m-checkbox${checked ? ' checked=""' : ''}>${label}</m-checkbox>`).join('')}</div>`;

const OVERVIEW = resolve(import.meta.dir, '../../data/overview');
/** A day ahead in the JSON (`{day+7}`), written when the page is served: the figure and its code have the same one. */
const withDays = (html: string): string => html.replace(/\{day\+(\d+)\}/g, (_, days: string) => {
  const day = new Date();
  day.setDate(day.getDate() + Number(days));
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
});
/** A value's figure and what its code is written from: the same options, save those its `preview` sets apart (schema.ts). */
function makeValue(slug: string, value: PlaygroundValueSpec): Made {
  if (!value.content) return { markup: '' };
  const template = TEMPLATES[value.content.template];
  if (!template) throw new Error(`data/overview/${slug}.json: no template ${value.content.template}`);
  const layout = value.layout ? resolveLayout(value.layout) : undefined;
  const made = template(slug, value.content, value.config ?? {}, layout);
  if (!value.preview) return made;
  const shown = template(slug, { ...value.content, ...value.preview.set }, { ...value.config, ...value.preview.set }, layout);
  return { ...made, markup: shown.markup };
}
/** Every figure of a component with its code's element, for the check that they are the same (test/playground.test.ts). */
export function figuresOf(slug: string): { at: string; slug: string; markup: string; html: string; preview?: PlaygroundValueSpec['preview'] }[] {
  const file = resolve(OVERVIEW, `${slug}.json`);
  if (!existsSync(file)) return [];
  const spec = JSON.parse(readFileSync(file, 'utf8')) as PlaygroundPageSpec;
  const values = [...(['hero', 'glance'] as const).flatMap(key => spec[key] ? [[key, spec[key]!] as const] : []), ...spec.groups.flatMap(group => group.values.map(value => [`${group.key}/${value.label}`, value] as const))];
  return values.map(([at, value]) => {
    const made = makeValue(slug, value);
    const config = made.config || value.config ? { ...value.config, ...made.config, ...value.config } : undefined;
    const codes = codesOf(slug, { config, vanilla: value.vanilla ?? made.vanilla, slug: made.slug, after: made.after, items: made.items });
    return { at, slug: made.slug ?? slug, markup: made.markup, html: codes.html ?? '', preview: value.preview };
  });
}
/** A component's playground groups from its JSON, validated; a template it names must exist. */
function playgroundSections(slug: string): PropertySection[] | undefined {
  const file = resolve(OVERVIEW, `${slug}.json`);
  if (!existsSync(file)) return undefined;
  const spec = JSON.parse(readFileSync(file, 'utf8')) as PlaygroundPageSpec;
  const errors = validatePlaygroundPage(spec);
  if (errors.length) throw new Error(`data/overview/${slug}.json: ${errors.join('; ')}`);
  return spec.groups.map(group => ({
    key: group.key, title: group.title, text: group.text, apart: true, row: group.row, single: group.single, set: group.set, stack: group.stack, pairs: group.pairs, quads: group.quads, tools: group.tools,
    values: group.values.map(value => {
      const made = makeValue(slug, value);
      return {
        label: value.label, name: value.name, tools: value.tools,
        markup: serverRender(renderFrame(resolveLayout(value.layout ?? group.layout), made.markup)),
        config: made.config || value.config ? { ...value.config, ...made.config, ...value.config } : undefined, vanilla: value.vanilla ?? made.vanilla, slug: made.slug, after: made.after, items: made.items,
      };
    }),
  }));
}
/** A page's single playground (its header's figure, or At a glance's), from its JSON; none when it declares none. */
function playgroundFigure(slug: string, key: 'hero' | 'glance'): string | undefined {
  const file = resolve(OVERVIEW, `${slug}.json`);
  if (!existsSync(file)) return undefined;
  const value = (JSON.parse(readFileSync(file, 'utf8')) as PlaygroundPageSpec)[key];
  return value && playgroundOf(slug, value, `playground-${key}`, key);
}
/** One value as a playground of its own: its figure and its lazy-loaded code payload. */
export function playgroundOf(slug: string, value: PlaygroundValueSpec, id: string, key = value.label): string {
  const made = makeValue(slug, value);
  // The page's options first in the code and over the template's, which adds what it shows (a sheet's content).
  const config = made.config || value.config ? { ...value.config, ...made.config, ...value.config } : undefined;
  const codes = optionCodes(value.tools, on => {
    const again = Object.keys(on).length && made.vanilla && value.content ? makeValue(slug, { ...value, content: { ...value.content, ...on } }) : made;
    return codesOf(slug, { config: withOptionsOn(config, on), vanilla: value.vanilla ?? again.vanilla, slug: made.slug, after: made.after, items: made.items });
  });
  const payload = codes.length ? registerPlaygroundCode(slug, `${id}-${key}-code`, codes) : null;
  return withDays(renderPlaygrounds({
    id, slug, frameworks: FRAMEWORK_LOGOS(),
    values: [{ key, name: value.name ?? `${slug.replace('-', ' ')}`, tools: value.tools, background: value.background,
      // One figure, no number: its frame alone, as a single value's.
      figure: serverRender(renderFrame(resolveLayout(value.layout), made.markup)),
      codeUrl: payload?.url,
      codeFrameworks: payload?.frameworks,
      developHref: `/components/${slug}/develop/`,
    }],
  }));
}
const idRefAttributes = new Set(['for', 'headers', 'form', 'list', 'aria-activedescendant', 'aria-controls', 'aria-describedby', 'aria-details', 'aria-errormessage', 'aria-flowto', 'aria-labelledby', 'aria-owns', 'popovertarget', 'commandfor']);
const paintRefAttributes = new Set(['style', 'fill', 'stroke', 'clip-path', 'filter', 'mask', 'marker-start', 'marker-mid', 'marker-end']);

/** One value's figure alone, with its own ids so related elements bind within this copy. */
export function valueFigure(slug: string, value: PlaygroundValueSpec, scope: string): string {
  const markup = makeValue(slug, value).markup;
  const ids = new Map<string, string>();
  const scoped = new HTMLRewriter().on('[id]', {
    element(element) {
      const id = element.getAttribute('id')!;
      const replacement = `${scope}-${id}`;
      ids.set(id, replacement);
      element.setAttribute('id', replacement);
    },
  }).transform(markup);
  if (!ids.size) return serverRender(markup);
  const references = new HTMLRewriter().on('*', {
    element(element) {
      for (const [attribute, text] of [...element.attributes]) {
        let next = text;
        if (idRefAttributes.has(attribute)) next = text.replace(/\S+/g, id => ids.get(id) ?? id);
        if ((attribute === 'href' || attribute === 'xlink:href') && text.startsWith('#')) {
          const target = ids.get(text.slice(1));
          if (target) next = `#${target}`;
        }
        if (paintRefAttributes.has(attribute)) next = next.replace(/url\(#([^)]*)\)/g, (original, id: string) => ids.has(id) ? `url(#${ids.get(id)})` : original);
        if (next !== text) element.setAttribute(attribute, next);
      }
    },
  }).transform(scoped);
  return serverRender(references);
}
export const playgroundHero = (slug: string): string | undefined => playgroundFigure(slug, 'hero');

/** The components whose Overview is in data/overview. */
export const PLAYGROUND_PAGES = ['progress', 'loading-indicator', 'tooltip', 'text-field', 'select', 'search', 'timepicker', 'datepicker', 'tabs', 'navigation-bar', 'navigation-rail', 'navigation-drawer', 'toolbar', 'card', 'list', 'divider', 'badge', 'carousel', 'checkbox', 'switch', 'radios', 'chips', 'slider', 'button', 'button-group', 'extended-fab', 'fab', 'fab-menu', 'icon-button', 'split-button', 'segmented-button', 'dialog', 'menu', 'side-sheet', 'bottom-sheet', 'snackbar', 'app-bar', 'scaffold'] as const;
const playgroundPages = Object.fromEntries(PLAYGROUND_PAGES.map(slug => [slug, playgroundSections(slug)!]));

// A settings-card recipe for the scroll fields' Usage: a card of rows, one open at a time with its
// fields inline (the owner, 2026-12-16; the idea from M3's scroll-fields guidelines figure, our own
// content and styling). The rows read their value through the list item's own trailing text — the
// item takes no slotted trailing content — and the wiring is src/client/catalog/scroll-fields.ts.
const scrollSettingsRow = (key: string, headline: string, readout: string, expanded = false) =>
  m('list', { 'aria-label': headline }, m('list-item', { 'data-settings-row': key, headline, 'trailing-text': readout, role: 'button', tabindex: '0', ...(expanded ? { 'aria-expanded': 'true' } : { 'aria-expanded': 'false' }) }));
const scrollSettingsPanel = (key: string, open: boolean, fields: string) =>
  `<div data-settings-panel="${key}"${open ? '' : ' hidden'} style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;justify-content:center;padding:4px 16px 16px">${fields}</div>`;
const scrollSettingsCard = () => `<div data-scroll-settings-card style="width:min(100%, 500px)">`
  + m('card', { variant: 'outlined' },
    scrollSettingsRow('date', 'Date', 'Oct 21, 2025', true)
    + scrollSettingsPanel('date', true,
      m('scroll-field', { label: 'Day', 'data-settings-field': 'day', values: JSON.stringify(Array.from({ length: 31 }, (_, i) => String(i + 1))), value: '21' })
      + m('scroll-field', { label: 'Month', 'data-settings-field': 'month', values: JSON.stringify(SETTINGS_MONTHS), value: 'Oct' })
      + m('scroll-field', { label: 'Year', 'data-settings-field': 'year', values: JSON.stringify(Array.from({ length: 11 }, (_, i) => String(2020 + i))), value: '2025' }))
    + scrollSettingsRow('time', 'Time', '10:30 AM')
    + scrollSettingsPanel('time', false,
      m('scroll-field', { label: 'Hour', 'data-settings-field': 'hour', values: JSON.stringify(Array.from({ length: 12 }, (_, i) => String(i + 1))), value: '10' })
      + m('scroll-field', { label: 'Minute', 'data-settings-field': 'minute', values: JSON.stringify(Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))), value: '30', loop: true })
      + m('scroll-field', { label: 'Period', 'data-settings-field': 'period', values: '["AM","PM"]', value: 'AM', size: 'medium' }))
    + scrollSettingsRow('heart', 'Heart rate', '128 bpm')
    + scrollSettingsPanel('heart', false,
      `<div style="display:flex;gap:12px;align-items:center" data-scroll-toggle-pair>`
      + m('scroll-field', { label: 'Heart rate', values: JSON.stringify(Array.from({ length: 161 }, (_, i) => 40 + i)), value: '128' })
      + m('icon-button', { variant: 'standard', 'aria-label': 'Switch to keyboard input', icon: symbols.edit, 'data-scroll-mode-toggle': '' })
      + `</div>`))
  + `</div>`;

/** The recipe's own code, as the figure's copyable snippet. */
export function scrollSettingsCardCode(): string {
  return `import { createCard } from 'material';
import createScrollField from 'material/components/scroll-field';
import 'material/styles/base';
import 'material/styles/card';
import 'material/styles/list';
import 'material/styles/scroll-field';

const months = ${JSON.stringify([...SETTINGS_MONTHS])};
const daysIn = (year, month) => new Date(year, months.indexOf(month) + 1, 0).getDate();

const day = createScrollField({ label: 'Day', values: Array.from({ length: 31 }, (_, i) => String(i + 1)), value: '21' });
const month = createScrollField({ label: 'Month', values: months, value: 'Oct' });
const year = createScrollField({ label: 'Year', values: Array.from({ length: 11 }, (_, i) => String(2020 + i)), value: '2025' });
const card = createCard({ variant: 'outlined' });

// A row that reads the fields' value; the days follow the month, leap years included.
const row = document.createElement('m-list-item');
row.setAttribute('headline', 'Date');
row.setAttribute('trailing-text', 'Oct 21, 2025');
const list = document.createElement('m-list');
list.setAttribute('aria-label', 'Date');
list.append(row);
const readout = () => \`\${month.getValue()} \${day.getValue()}, \${year.getValue()}\`;
const syncDays = () => {
  const days = daysIn(Number(year.getValue()), month.getValue());
  day.setValues(Array.from({ length: days }, (_, i) => String(i + 1)));
  if (Number(day.getValue()) > days) day.setValue(String(days));
};
for (const field of [day, month, year]) {
  field.on('change', () => {
    if (field !== day) syncDays();
    row.setAttribute('trailing-text', readout());
  });
}

card.element.append(list, day.element, month.element, year.element);
document.body.append(card.element);
`;
}

const PROPERTIES: Partial<Record<string, PropertySection[]>> = {
  ...ADDON_PROPERTIES,
  ...playgroundPages,
  // The app bar: its anatomy, a figure, then its playgrounds (data/overview/app-bar.json).
  'app-bar': [appBarAnatomySection, ...playgroundPages['app-bar']!],
  // The card's anatomy too, a figure.
  card: [...cardAnatomy, ...playgroundPages.card!],
  // Scroll fields guidance from m3.material.io/components/scroll-fields/{overview,specs,guidelines,accessibility},
  // read 2026-12-14.
  'scroll-fields': [
    {
      key: 'usage',
      title: 'Usage',
      text: 'Scroll fields are best for choosing from ordered numbers or short lists, and can be paired for value-plus-unit measurements or placed beside other controls.',
      textHtml: 'Scroll fields are best for choosing from ordered numbers or short lists, and can be paired for value-plus-unit measurements or placed beside other controls. Label each field when multiple fields sit side by side, place a keyboard-input toggle near the field, and use <a href="/components/timepicker/">Time picker</a> for time of day. See <a href="https://m3.material.io/components/scroll-fields/guidelines">M3 guidelines</a>.',
      values: [
        {
          label: 'numbers',
          name: 'Numbers (heart rate)',
          markup: m('scroll-field', { label: 'Target bpm', values: JSON.stringify(Array.from({ length: 121 }, (_, i) => 60 + i)), value: '128', size: 'medium' }),
        },
        {
          label: 'units-temp',
          name: 'Paired value and unit (temperature)',
          markup: `<div style="display:flex;gap:12px;align-items:flex-end">`
            + m('scroll-field', { label: 'Temp', values: JSON.stringify(Array.from({ length: 51 }, (_, i) => 50 + i)), value: '72', size: 'small' })
            + m('scroll-field', { label: 'Unit', values: '["°F","°C"]', value: '°F', size: 'small' })
            + `</div>`,
        },
        {
          label: 'units-volume',
          name: 'Paired value and unit (volume)',
          markup: `<div style="display:flex;gap:12px;align-items:flex-end">`
            + m('scroll-field', { label: 'Amount', values: JSON.stringify(Array.from({ length: 41 }, (_, i) => (i * 0.1).toFixed(1))), value: '2.7', size: 'medium' })
            + m('scroll-field', { label: 'Unit', values: '["L","oz"]', value: 'L', size: 'small' })
            + `</div>`,
        },
        {
          label: 'controls',
          name: 'Beside other controls',
          markup: `<div style="display:flex;flex-direction:column;gap:12px;align-items:center">`
            + m('scroll-field', { label: 'Repeat every', values: '["1","2","3","4","5","6"]', value: '2', size: 'small' })
            + m('chips', { selection: 'multi', 'aria-label': 'Days' },
              ['Mon', 'Wed', 'Fri'].map((day, i) => m('chip', { value: day, selected: i !== 1 }, day)).join(''))
            + `</div>`,
        },
        {
          label: 'labelled',
          name: 'Labelled fields side by side',
          markup: `<div style="display:flex;gap:12px;align-items:flex-end">`
            + m('scroll-field', { label: 'Hour', values: JSON.stringify(Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))), value: '00', size: 'small', loop: true })
            + m('scroll-field', { label: 'Min', values: JSON.stringify(Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))), value: '15', size: 'small', loop: true })
            + m('scroll-field', { label: 'Sec', values: JSON.stringify(Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))), value: '00', size: 'small', loop: true })
            + `</div>`,
        },
        {
          label: 'keyboard-toggle',
          name: 'With keyboard-input toggle',
          markup: `<div style="display:flex;gap:12px;align-items:center" data-scroll-toggle-pair>`
            + m('scroll-field', { label: 'Calories', values: JSON.stringify(Array.from({ length: 40 }, (_, i) => (i + 1) * 50)), value: '450', size: 'medium' })
            + m('icon-button', { variant: 'standard', 'aria-label': 'Switch to keyboard input', icon: symbols.edit, 'data-scroll-mode-toggle': '' })
            + `</div>`,
        },
        {
          label: 'settings-card',
          name: 'A settings card (recipe)',
          markup: scrollSettingsCard(),
          vanilla: scrollSettingsCardCode(),
        },
      ],
    },
    {
      key: 'anatomy',
      title: 'Anatomy',
      text: 'Scroll mode has a container, inactive values, and an active value; input mode has a selected container, selected active value, and cursor.',
      textHtml: 'In scroll mode a field has a container, inactive values (45 px, outline), and a centred active value (57 px, on-surface). In text-input mode it shows a selected container (2 px primary outline), the selected active value, and a text cursor. See <a href="https://m3.material.io/components/scroll-fields/specs">M3 specs</a>.',
      values: [
        {
          label: 'scroll-mode',
          name: 'Scroll mode: container, inactive value, active value',
          markup: m('scroll-field', { label: 'Scroll mode', values: '["10","11","12","13","14"]', value: '12', size: 'small' }),
        },
        {
          label: 'input-mode',
          name: 'Input mode: selected container, selected active value, cursor',
          markup: m('scroll-field', { label: 'Input mode', values: '["10","11","12","13","14"]', value: '12', size: 'small', mode: 'input' }),
        },
      ],
    },
    {
      key: 'behavior',
      title: 'Behavior',
      text: 'Swipe, scroll with the wheel, or tap an inactive value to move to it; values snap to vertical centre.',
      textHtml: 'Swipe, scroll with the wheel, or tap an inactive value above or below to move to it; values snap to vertical centre with the active item larger and darker. Clicking the active value or pressing <strong>Space</strong>/<strong>Enter</strong> switches to keyboard input; string lists match from typed characters, and errors appear below the field. See <a href="https://m3.material.io/components/scroll-fields/guidelines">M3 guidelines</a>.',
      values: [
        {
          label: 'looping',
          name: 'Looping scroll and snap',
          markup: m('scroll-field', { label: 'Month', values: '["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]', value: 'Jun', size: 'medium', loop: true }),
        },
        {
          label: 'error',
          name: 'Error message below the field',
          markup: m('scroll-field', { label: 'Limit', values: '["10","20","30","40","50"]', value: '50', size: 'medium', error: 'Value exceeds limit' }),
        },
      ],
    },
    {
      key: 'sizing',
      title: 'Sizing',
      text: 'Three presets for up to four digits: small (100 dp), medium (120 dp in specs / 144 dp in guidelines), large (186 dp). Avoid consecutive five-digit lists.',
      textHtml: 'Material recommends up to four digits across three presets: small (1–2 digits, 100 dp), medium (3 digits — 144 dp in guidelines, 120 dp in specs and material), and large (4 digits, 186 dp). <strong>Don’t:</strong> avoid consecutive five-digit lists; use stepped intervals or a <a href="/components/text-field/">Text field</a> instead. A 10,000-item windowing test is on <a href="/preview/scroll-field/">/preview/scroll-field/</a>. See <a href="https://m3.material.io/components/scroll-fields/specs">M3 specs</a>.',
      values: [
        { label: 'small', name: 'Small (1–2 digits, 100 dp)', markup: m('scroll-field', { label: 'Small', values: '["00","05","10","15","20","25","30"]', value: '15', size: 'small', loop: true }) },
        { label: 'medium', name: 'Medium (3 digits, 120 dp in specs / 144 dp in guidelines)', markup: m('scroll-field', { label: 'Medium', values: '["100","120","140","160","180"]', value: '140', size: 'medium' }) },
        { label: 'large', name: 'Large (4 digits, 186 dp)', markup: m('scroll-field', { label: 'Large', values: '["1000","1250","1500","1750","2000"]', value: '1500', size: 'large' }) },
      ],
    },
    {
      key: 'placement',
      title: 'Placement',
      text: 'Place scroll fields inline whenever possible; use a non-modal dialog when space is short, and a modal dialog rarely.',
      textHtml: 'Place scroll fields inline whenever possible so surrounding context stays visible. Use a non-modal dialog when space is short, and a modal dialog only rarely (<strong>Caution</strong>) when the UI is too cluttered for a non-modal container. See <a href="https://m3.material.io/components/scroll-fields/guidelines">M3 guidelines</a>.',
      values: [
        {
          label: 'inline',
          name: 'Inline (preferred): beside surrounding content',
          markup: `<div style="width:260px">` + m('card', { variant: 'outlined' },
            `<div style="padding:16px;display:flex;flex-direction:column;gap:12px;align-items:center">`
            + `<div style="width:100%;display:flex;justify-content:space-between;font-size:13px;color:var(--mtrl-sys-color-on-surface-variant)"><span>f/2.8</span><span>1/250 s</span></div>`
            + m('divider', {})
            + m('scroll-field', { label: 'ISO', values: '["100","200","400","800","1600"]', value: '400', size: 'medium' })
            + `</div>`) + `</div>`,
        },
        {
          label: 'non-modal',
          name: 'Non-modal dialog: compact popover when space is short',
          markup: `<div style="width:280px">` + m('card', { variant: 'elevated' },
            `<div style="padding:16px;display:flex;flex-direction:column;gap:12px">`
            + `<div style="font:500 14px/20px var(--font-sans);color:var(--mtrl-sys-color-on-surface)">Custom amount</div>`
            + `<div style="display:flex;gap:12px;justify-content:center">`
            + m('scroll-field', { label: 'Value', values: '["1.5","2.0","2.5","2.7","3.0"]', value: '2.7', size: 'medium' })
            + m('scroll-field', { label: 'Unit', values: '["L","oz"]', value: 'L', size: 'small' })
            + `</div>`
            + `<div style="display:flex;justify-content:flex-end;gap:8px">`
            + m('button', { variant: 'text', size: 's' }, 'Cancel')
            + m('button', { variant: 'filled', size: 's' }, 'Apply')
            + `</div></div>`) + `</div>`,
        },
        {
          label: 'modal',
          name: 'Modal dialog (caution): use rarely',
          markup: `<div style="width:280px">` + m('card', { variant: 'elevated' },
            `<div style="padding:20px;display:flex;flex-direction:column;gap:14px">`
            + `<div style="font:500 18px/24px var(--font-sans);color:var(--mtrl-sys-color-on-surface)">Set temperature</div>`
            + `<div style="display:flex;gap:12px;justify-content:center">`
            + m('scroll-field', { label: 'Temp', values: '["68","70","72","74","76"]', value: '72', size: 'small' })
            + m('scroll-field', { label: 'Unit', values: '["°F","°C"]', value: '°F', size: 'small' })
            + `</div>`
            + m('divider', {})
            + `<div style="display:flex;justify-content:flex-end;gap:8px">`
            + m('button', { variant: 'text', size: 's' }, 'Cancel')
            + m('button', { variant: 'text', size: 's' }, 'OK')
            + `</div></div>`) + `</div>`,
        },
      ],
    },
    {
      key: 'adaptive',
      title: 'Adaptive design',
      text: 'Increase field height and width on larger screens; keep inactive values cropped and corner radius at least 16 dp.',
      textHtml: 'On larger screens, increase field width and height (for example with <code>sizing="fill"</code>) to fit the container comfortably. Customisations must keep inactive values visually cropped at the top and bottom edges and preserve a corner radius of at least 16 dp. See <a href="https://m3.material.io/components/scroll-fields/guidelines">M3 guidelines</a>.',
      stack: true,
      values: [
        {
          label: 'fill',
          name: 'Fill container width (corner radius ≥ 16 dp, cropped inactive values)',
          markup: `<div style="width:min(100%, 320px)">${m('scroll-field', { label: 'ISO', values: '["100","200","400","800","1600","3200"]', value: '800', sizing: 'fill' })}</div>`,
        },
      ],
    },
    {
      key: 'accessibility',
      title: 'Accessibility',
      text: 'Provide both swipe and keyboard text input, keep inactive-value targets at least 48 dp tall, and support Tab, Space/Enter, and Up/Down.',
      textHtml: 'Provide both swipe and keyboard text input (pair standalone fields with a nearby toggle button). Inactive-value tap targets must stay at least 48 dp tall. Keyboard navigation: <strong>Tab</strong> focuses the field; <strong>Space</strong> or <strong>Enter</strong> activates text input; <strong>Up</strong> / <strong>Down</strong> selects the value above or below. See <a href="https://m3.material.io/components/scroll-fields/accessibility">M3 accessibility</a>.',
      values: [
        {
          label: 'targets',
          name: '48 dp minimum tap targets on inactive values',
          markup: `<div style="display:flex;align-items:center;gap:14px">`
            + m('scroll-field', { label: 'Minutes', values: '["13","14","15","16","17"]', value: '15', size: 'small' })
            + `<div style="display:flex;flex-direction:column;justify-content:space-between;height:184px;font:500 12px/16px var(--font-mono);color:var(--mtrl-sys-color-primary);margin-top:20px">`
            + `<span style="display:flex;align-items:center;height:48px;border-inline-start:2px solid var(--mtrl-sys-color-primary);padding-inline-start:8px">≥ 48 dp inactive</span>`
            + `<span style="display:flex;align-items:center;height:64px;border-inline-start:2px solid var(--mtrl-sys-color-outline);padding-inline-start:8px;color:var(--mtrl-sys-color-on-surface-variant)">Active value</span>`
            + `<span style="display:flex;align-items:center;height:48px;border-inline-start:2px solid var(--mtrl-sys-color-primary);padding-inline-start:8px">≥ 48 dp inactive</span>`
            + `</div></div>`,
        },
        {
          label: 'keyboard-table',
          name: 'Keyboard navigation',
          markup: `<div style="width:min(100%, 420px)">` + m('card', { variant: 'outlined' },
            `<table style="width:100%;border-collapse:collapse;font:400 14px/20px var(--font-sans);text-align:start">`
            + `<thead><tr style="border-bottom:1px solid var(--mtrl-sys-color-outline-variant)">`
            + `<th style="padding:10px 14px;font-weight:500;color:var(--mtrl-sys-color-on-surface-variant)">Key</th>`
            + `<th style="padding:10px 14px;font-weight:500;color:var(--mtrl-sys-color-on-surface-variant)">Action</th></tr></thead>`
            + `<tbody>`
            + `<tr style="border-bottom:1px solid var(--mtrl-sys-color-outline-variant)"><td style="padding:10px 14px"><code>Tab</code></td><td style="padding:10px 14px">Focuses the scroll field</td></tr>`
            + `<tr style="border-bottom:1px solid var(--mtrl-sys-color-outline-variant)"><td style="padding:10px 14px"><code>Space</code> / <code>Enter</code></td><td style="padding:10px 14px">Activates text-input mode (Enter commits, Escape cancels)</td></tr>`
            + `<tr style="border-bottom:1px solid var(--mtrl-sys-color-outline-variant)"><td style="padding:10px 14px"><code>Up</code> / <code>Down</code></td><td style="padding:10px 14px">Selects the value above or below</td></tr>`
            + `<tr><td style="padding:10px 14px"><code>PageUp</code> / <code>PageDown</code></td><td style="padding:10px 14px">Jumps by 10 items (Home / End jump to ends)</td></tr>`
            + `</tbody></table>`) + `</div>`,
        },
      ],
    },
  ],
};

// A component at a glance, as m3.material.io's component pages open: a few points in our own
// words, from the component's document (docs/components/<slug>.md), beside the component in a
// phone screen.
export interface ExpressiveNote { points: string; stage?: string; caption: string; kind?: string; advice?: string; endNote?: string }
// A music app, scrollable inside the phone: one list per destination of the bar, the current one
// shown; choosing a destination shows its list (src/client/catalog/navigation-bar.ts).
const destinationsOfPhone = [{ value: 'home', label: 'Home', icon: symbols.home }, { value: 'music', label: 'Music', icon: symbols.libraryMusic }, { value: 'podcasts', label: 'Podcasts', icon: symbols.podcasts }];
const shelves: Record<string, string[][]> = {
  home: [['Morning mix', 'Made for you', '25 songs'], ['Focus', 'Instrumental, calm', '40 songs'], ['Recently played', 'Mirror lake and 11 more', '12 songs'], ['Road trip', 'Your playlist', '58 songs'], ['New releases', 'From artists you follow', '18 songs'], ['Late night', 'Slow and low', '31 songs']],
  music: [['Mirror lake', 'Waterhouse', '2:44'], ['Honeydew', 'Waterhouse', '3:25'], ['Paper boats', 'The Lindens', '3:58'], ['Northern line', 'Ada Vale', '4:12'], ['Glasshouse', 'The Lindens', '3:07'], ['Slow river', 'Ada Vale', '5:01'], ['Small hours', 'Waterhouse', '3:39']],
  podcasts: [['How cities grow', 'Urban Notes, episode 42', '38 min'], ['The kitchen table', 'Food Talk, episode 117', '52 min'], ['Night sky in winter', 'Look Up, episode 9', '27 min'], ['Learning to listen', 'Quiet Hours, episode 3', '44 min'], ['Small engines', 'Workshop, episode 71', '33 min']],
};
const labels: Record<string, string> = { home: 'Home', music: 'Music', podcasts: 'Podcasts' };
const lists = (boxes: Record<string, string[][]> = shelves, names: Record<string, string> = labels, first = 'home') => Object.entries(boxes).map(([box, rows]) => `<ul class="property-phone__list" data-for="${box}" tabindex="0" aria-label="${names[box]}"${box === first ? '' : ' hidden'}>`
  + rows.map(([who, what, when, state]) => `<li${state === 'unread' ? ' class="is-unread"' : ''}><span><strong>${who}</strong><span>${what}</span></span><span>${when}${state === 'unread' ? '<span class="property-phone__unread" aria-label="Unread"></span>' : ''}</span></li>`).join('') + '</ul>').join('');
const phone = () => `<div class="property-phone"><div class="property-phone__screen">${lists()}`
  + m('navigation-bar', { value: 'home', 'aria-label': 'Music app' }, destinationsOfPhone.map(place => m('navigation-bar-item', { value: place.value, icon: place.icon }, place.label)).join(''))
  + `<div class="property-phone__home" aria-hidden="true"><span></span></div></div></div>`;
const tablet = (navigation: string, content = lists(), bleed = false) => `<div class="property-phone property-phone--tablet${bleed ? ' property-phone--bleed' : ''}"><div class="property-phone__screen property-phone__screen--side">${navigation}<div class="property-phone__content">${content}</div></div></div>`;
// As the drawer's: the mail app, the rail expanded (M3 Expressive's replacement for the drawer), its menu
// button kept so it collapses and expands; the screen runs off the stage's right and bottom edges.
const NOTES: Partial<Record<string, ExpressiveNote>> = {
  ...ADDON_NOTES,
  // https://m3.material.io/components/scroll-fields/overview (read 2026-12-14)
  'scroll-fields': {
    points: '<ul><li>Two input modes: vertical scroll and direct keyboard text input.</li>'
      + '<li>Three recommended sizes: small (1–2 digits), medium (3 digits), and large (4 digits).</li>'
      + '<li>Finite or infinitely looping lists.</li>'
      + '<li>Combine fields side by side to select a value and its unit of measurement.</li></ul>',
    stage: `<div style="display:flex;gap:12px;align-items:flex-end;justify-content:center;padding:16px">`
      + m('scroll-field', { label: 'Temp', values: JSON.stringify(Array.from({ length: 51 }, (_, i) => 50 + i)), value: '72', size: 'small' })
      + m('scroll-field', { label: 'Unit', values: '["°F","°C"]', value: '°F', size: 'small' })
      + `</div>`,
    caption: 'Paired scroll fields for temperature and unit. Try the six-field factory demo at /preview/scroll-field/.',
    kind: 'scroll-fields',
  },
  divider: {
    points: '<ul><li>A thin line that groups content in lists and containers.</li>'
      + '<li>Full width between groups; inset between the items of one group.</li>'
      + '<li>Horizontal between rows, vertical between items in a row.</li>'
      + '<li>Decorative: it is hidden from assistive technology unless it separates real sections.</li></ul>',
    caption: 'Settings in two groups: an inset divider within the first, a full-width one between them.', kind: 'divider',
  },
  progress: {
    points: '<ul><li>How far a task has come, or that it goes on: an upload, a download, a page loading.</li>'
      + '<li>A line or a circle, flat or wavy, thin or thick.</li>'
      + '<li>With a value, from 0 to its maximum; indeterminate, when the end is not known.</li>'
      + '<li>The value can show as a percentage; its label for screen readers is <code>aria-label</code>.</li></ul>',
    caption: 'A map downloading: 72 percent, with the choice to stop.', kind: 'progress',
  },
  'loading-indicator': {
    points: '<ul><li>A short wait, shown as a shape that changes: a screen loading, a list refreshing.</li>'
      + '<li>Bare, or on a primary-container circle for contrast over content.</li>'
      + '<li>It loops while the wait is open-ended, or shows a value from 0 to 1.</li>'
      + '<li>From 24 to 240 pixels: 48 by default.</li></ul>',
    caption: 'A list of tables refreshing, the indicator contained over it.', kind: 'loading-indicator',
  },
  timepicker: {
    // https://m3.material.io/components/time-pickers/overview (read 2026-12-03): scroll pickers inline, dial pickers in a
    // modal, an option to swap to input pickers; 12-hour or 24-hour, horizontal or vertical.
    points: '<ul><li>A time, chosen on scroll fields, on a dial or typed.</li>'
      + '<li>Scroll fields in the page, a dial in a dialog, and a toggle to type the time instead.</li>'
      + '<li>12-hour or 24-hour, with seconds where they matter; the value is 24-hour either way.</li>'
      + '<li>Upright, or on its side with the dial beside the time.</li></ul>',
    caption: 'A time typed rather than scrolled or dialled.', kind: 'timepicker',
  },
  datepicker: {
    points: '<ul><li>A date, or a start and an end.</li>'
      + '<li>Docked under its field, in a dialog, or in a dialog opened on date entry.</li>'
      + '<li>The calendar opens on the days, the months or the years.</li>'
      + '<li>The arrow keys move through the calendar; Escape closes it.</li></ul>',
    caption: 'A date typed in a dialog, with the calendar a press away.', kind: 'datepicker',
  },
  tooltip: {
    points: '<ul><li>A short label or a few lines of context for a button or another element.</li>'
      + '<li>Plain, to name what an icon button does; rich, to say more about a feature.</li>'
      + '<li>It shows on hover and on keyboard focus, and hides when they end.</li>'
      + '<li>It adds to an element\'s name, never replaces it: the button keeps its own <code>aria-label</code>.</li></ul>',
    caption: 'An icon button named by its plain tooltip, at the top of a phone.', kind: 'tooltip',
  },
  snackbar: {
    points: '<ul><li>A brief update about something the app did or will do, at the bottom of the screen.</li>'
      + '<li>It does not interrupt: people carry on without touching it.</li>'
      + '<li>One at a time; a new one waits for the last, or replaces it.</li>'
      + '<li>One action at most, such as Undo; a close button is optional.</li></ul>',
    caption: 'A mail app: choose a message to archive it, Undo to bring it back.', kind: 'snackbar',
  },
  'side-sheet': {
    points: '<ul><li>Secondary content or controls beside the page: filters, details, settings.</li>'
      + '<li>Standard, beside the page, which stays in use; or modal, over a scrim, for a task to finish first.</li>'
      + '<li>At the end edge, or the start, in the reading direction.</li>'
      + '<li>Modal, it keeps focus inside, and Escape or the scrim closes it.</li></ul>',
    caption: 'A shop\'s filters in a modal side sheet, over its results under a scrim.', kind: 'side-sheet',
  },
  'bottom-sheet': {
    points: '<ul><li>Secondary content anchored to the bottom of the screen, most often on a phone.</li>'
      + '<li>Standard, with the page still in use; or modal, over a scrim.</li>'
      + '<li>Dragged up to expand, down to collapse or dismiss; its handle does the same from the keyboard.</li>'
      + '<li>Partly open at its peek height, or expanded.</li></ul>',
    // As M3's figure (the owner's reference, 2026-11-26): a photo's actions in a list, at the bottom of a phone.
    stage: phoneSheet('https://picsum.photos/id/1080/840/520', 'Strawberries in a punnet', sheetRows([['Share', symbols.share], ['Get link', symbols.link], ['Edit name', symbols.edit]]), false),
    caption: 'A photo\'s actions in a bottom sheet, as a list.', kind: 'bottom-sheet',
  },
  search: {
    points: '<ul><li>A bar that opens into a view of suggestions, recent searches or results.</li>'
      + '<li>Docked under the bar on large screens; full-screen on a phone.</li>'
      + '<li>A leading icon, an action such as voice, or the account\'s avatar.</li>'
      + '<li>The arrow keys move through the suggestions; Escape closes the view.</li></ul>',
    caption: 'A recipe app\'s search bar: press it to see recent searches.', kind: 'search',
  },
  radios: {
    points: '<ul><li>One option out of a set, all of them visible at once.</li>'
      + '<li>For two to five options; a select for longer lists.</li>'
      + '<li>The whole row, label included, is the target; the arrow keys move the choice.</li>'
      + '<li>A real form value: <code>name</code>, <code>value</code>, <code>required</code>.</li></ul>',
    caption: 'A checkout\'s delivery choice: one of three.', kind: 'radios',
  },
  chips: {
    points: '<ul><li>Compact elements for an action, a filter, an entry or a suggestion.</li>'
      + '<li>Four types: assist, filter, input and suggestion.</li>'
      + '<li>A group of filter chips allows one choice, or several.</li>'
      + '<li>Arrow keys move along a group; Delete removes an input chip.</li></ul>',
    caption: 'Filters over a restaurant, and assist chips for what to do next.', kind: 'chips',
  },
  slider: {
    points: '<ul><li>A value, or a range, picked along a track: volume, brightness, a price.</li>'
      + '<li>Standard, centred or range; five sizes, from XS to XL.</li>'
      + '<li>From size M, an icon inside the track; with a step, it snaps to set values.</li>'
      + '<li>The arrow keys move it, Page Up and Down by larger steps, Home and End to the ends.</li></ul>',
    caption: 'A phone\'s volume and brightness, size M with their icons.', kind: 'slider',
  },
  switch: {
    points: '<ul><li>Turns one setting on or off, at once: no save button.</li>'
      + '<li>For a choice that applies immediately; a checkbox for one confirmed later, in a form.</li>'
      + '<li>On, its handle shows a check, or an icon of your own; a line of supporting text says what it does.</li>'
      + '<li>A real form control: <code>name</code>, <code>value</code>, <code>required</code>.</li></ul>',
    caption: 'A phone\'s settings: each switch takes effect as it is turned.', kind: 'switch',
  },
  'text-field': {
    points: '<ul><li>Text a person types: a name, an email, an amount, a search.</li>'
      + '<li>Filled or outlined; a label that moves up when the field has a value.</li>'
      + '<li>Icons, a prefix or a suffix, and a line of supporting text or a character count under it.</li>'
      + '<li>A real input in a form: <code>name</code>, <code>type</code>, <code>required</code>, <code>pattern</code>, <code>autocomplete</code>.</li></ul>',
    caption: 'A delivery form: a name, and a note with a character count.', kind: 'text-field',
  },
  select: {
    points: '<ul><li>One choice from a short list, shown in a field: a size, a time, a country.</li>'
      + '<li>Filled or outlined, as a text field; its menu lists the options.</li>'
      + '<li>Options can carry an icon; one can be disabled.</li>'
      + '<li>A real form value: <code>name</code>, <code>required</code>, <code>value</code>.</li></ul>',
    caption: 'A train to book: open the field to choose; 9:15 is full.', kind: 'select',
  },
  checkbox: {
    points: '<ul><li>Choose any number of options from a list, or turn one option on or off.</li>'
      + '<li>A parent checkbox can stand for a group: checked when all are, indeterminate when some are.</li>'
      + '<li>The whole row, label included, is the target.</li>'
      + '<li>It joins a form like a native checkbox: <code>name</code>, <code>value</code>, <code>required</code>.</li></ul>',
    // A pizza order: All toppings checks or clears the four, and shows when some of them are chosen.
    caption: 'A parent checkbox over four toppings: indeterminate while some are chosen.', kind: 'checkbox',
  },
  menu: {
    points: '<ul><li>A short list of actions or choices, opened from a button and closed once one is chosen.</li>'
      + '<li>Each item a label, with an icon, a keyboard shortcut or a line of supporting text.</li>'
      + '<li>Dividers or gaps group the items; an item can open a submenu.</li>'
      + '<li>Arrow keys move through it; Escape closes it and returns focus to its button.</li></ul>',
    // A photo in a gallery, its menu open from the more button.
    // A photo in a gallery, its menu open from the more button (a catalog surface, as the sections' menus).
    caption: 'An editor\'s FAB opens its menu in front of the page: Undo and Redo, then Cut, Copy and Paste.', kind: 'menu',
  },
  // The button family at a glance: each in a small scene of its own, a card on the stage.
  button: {
    points: '<ul><li>An action a person can take: send, save, confirm, or go on to the next step.</li>'
      + '<li>Five variants by emphasis: filled for the one main action, then tonal, elevated, outlined and text.</li>'
      + '<li>A label, with an icon before or after it; five sizes, round or square.</li>'
      + '<li>A toggle button keeps its selected state.</li></ul>',
    caption: 'One main action, filled; a second, quieter one, as text.', kind: 'button',
  },
  'icon-button': {
    points: '<ul><li>One action shown as an icon alone, where the icon says enough: play, skip, like.</li>'
      + '<li>Four variants by emphasis: filled, tonal, outlined and standard.</li>'
      + '<li>Five sizes, narrow, default or wide, round or square.</li>'
      + '<li>A toggle keeps its state; its label for screen readers is <code>aria-label</code>.</li></ul>',
    caption: 'A music player: play filled and wide, the other controls standard, the heart a toggle. Play it, skip, or drag the bar.', kind: 'icon-button',
  },
  'button-group': {
    points: '<ul><li>Related buttons together: actions side by side, or a choice among options.</li>'
      + '<li>Standard groups space their buttons; connected groups join them into one control.</li>'
      + '<li>Plain actions, or a choice: one at a time, or several.</li>'
      + '<li>One variant, size and shape for every button in it.</li></ul>',
    // As M3's figure: an app's welcome screen, its first step between accessibility and language.
    caption: 'An app\'s welcome screen: Get started, between accessibility and language. Press one: it widens and its neighbours narrow.', kind: 'button-group',
  },
  // https://m3.material.io/components/segmented-buttons/overview and /guidelines (read 2026-12-03); its note:
  // "Segmented buttons are no longer recommended in the Material 3 expressive update".
  'segmented-button': {
    advice: '<strong>Deprecated.</strong> M3 Expressive no longer recommends segmented buttons, and material 3.17 deprecates them: use the <a class="text-link" href="/components/button-group/">connected button group</a>, which does most of the same with the expressive look. <a class="text-link" href="https://m3.material.io/components/segmented-buttons/overview">M3\'s note</a>',
    points: '<ul><li>Two to five options side by side, to choose an option, switch views or sort.</li>'
      + '<li>Single-select keeps one chosen; multi-select allows any number, none included.</li>'
      + '<li>Text, or an icon beside it; a check mark shows what is selected.</li></ul>',
    caption: 'A phone\'s data usage, for the month or for today: choosing a period shows its amount and the apps that used it.', kind: 'segmented-button',
  },
  'split-button': {
    points: '<ul><li>One main action and a menu of related ones, in two halves.</li>'
      + '<li>The leading half does the action; the trailing half opens the menu.</li>'
      + '<li>Filled, tonal, outlined or elevated, shared by both halves.</li>'
      + '<li>Five sizes, from XS to XL.</li></ul>',
    caption: 'Send now, or open the menu to schedule it.', kind: 'split-button',
  },
  fab: {
    points: '<ul><li>The screen\'s most important action, always within reach.</li>'
      + '<li>Placed at the end of the screen, above the content.</li>'
      + '<li>A container colour, or the colour itself, in Expressive and baseline sizes.</li>'
      + '<li>An icon alone: give it an <code>aria-label</code>.</li></ul>',
    caption: 'A notes app: the FAB adds a note.', kind: 'fab',
  },
  'extended-fab': {
    points: '<ul><li>The screen\'s most important action, with its name beside the icon.</li>'
      + '<li>Clearer than a FAB when the icon alone could be read two ways.</li>'
      + '<li>Expressive and baseline sizes; the icon before the label or after it.</li>'
      + '<li>A container colour, or the colour itself.</li></ul>',
    caption: 'A mail app: Compose, named so it cannot be mistaken.', kind: 'extended-fab',
  },
  'fab-menu': {
    points: '<ul><li>A FAB that opens a few related actions, two to six.</li>'
      + '<li>The FAB turns into a close button while the menu is open.</li>'
      + '<li>Primary, secondary or tertiary colours, in three sizes.</li>'
      + '<li>Each item an icon and a label.</li></ul>',
    caption: 'A notes app: open the menu to choose what to create.', kind: 'fab-menu',
  },

  dialog: {
    points: '<ul><li>A short task or a decision that needs an answer before going on: it interrupts on purpose.</li>'
      + '<li>A title, content such as a message or a few choices, and the actions at the end.</li>'
      + '<li>A scrim dims the page behind it; keyboard focus stays inside until it closes.</li>'
      + '<li>Two variants: a basic dialog, small or medium, and a full-screen one on a phone.</li></ul>',
    caption: 'An alarm\'s sound, chosen in a dialog: OK keeps the choice, Cancel leaves it.', kind: 'dialog',
  },
  list: {
    points: '<ul><li>Rows of related items to scan, find one, and act on it.</li>'
      + '<li>Each item a headline, with supporting text or an overline, and content before and after it.</li>'
      + '<li>Standard or segmented: the same list, on the surface or as separate tiles.</li>'
      + '<li>Items can act, or be chosen one at a time or several at once; the selected ones are highlighted.</li></ul>',
    caption: 'A task list: choose the tasks that are done.', kind: 'list',
  },
  badge: {
    points: '<ul><li>A small mark on an icon that says something changed there: new messages, a count, a status.</li>'
      + '<li>Small, a dot; large, a label of up to four characters.</li>'
      + '<li>On navigation destinations through their <code>badge</code> attribute, an empty value for the dot; anywhere else with <code>&lt;m-badge&gt;</code>.</li>'
      + '<li>Give it a label for screen readers, such as <code>badge-label="3 new messages"</code>.</li></ul>',
    caption: 'A messaging app\'s destinations: counts on Mail, Chat and Meet, a dot on Rooms.', kind: 'badge',
  },
  'app-bar': {
    points: '<ul><li>The current screen\'s title, a navigation button and its most important actions, at the top.</li>'
      + '<li>Small and centre-aligned bars use one row. Medium and large bars have a second row for the title.</li>'
      + '<li>Medium flexible and large flexible add a subtitle, centred text and an optional image above the title.</li>'
      + '<li>As the page scrolls, the bar takes its scrolled colour and a level of elevation. Medium, large and flexible bars can compress to one row.</li>'
      + '<li>It follows the window\'s scrolling, or an element\'s, named by <code>scroll-target</code>.</li></ul>',
    stage: phoneTop('large', true), caption: 'A large app bar over a library: scroll the list to compress it.', kind: 'app-bar',
    // M3's app bars page, read 2026-12-13: medium flexible and large flexible replace medium and large.
    endNote: 'M3 Expressive recommends medium flexible and large flexible app bars over the baseline medium and large variants. material has shipped both since 3.17.0. <a class="text-link" href="https://m3.material.io/components/app-bars/overview#0d652c97-f778-4d07-819b-58386137aa32">M3\'s note</a>',
  },
  carousel: {
    points: '<ul><li>A collection to browse rather than read in full: photos, artwork, featured entries.</li>'
      + '<li>Its items change size as they scroll, and settle into place.</li>'
      + '<li>Five layouts: multi-browse, uncontained, hero, centred hero and full-screen.</li>'
      + '<li>Scrolling settles on an item by default; an uncontained carousel scrolls freely.</li></ul>',
    caption: 'Places to explore in the hero layout: one large photo, the next one narrow, and a button to show them all. Drag or scroll it.', kind: 'carousel',
  },
  card: {
    points: '<ul><li>One subject on one surface: its media, a title, supporting text and its actions.</li>'
      + '<li>The card puts its sections in M3\'s order: media, header, content, then actions.</li>'
      + '<li>Elevated, filled or outlined, by how much it should stand out.</li>'
      + '<li>The whole card can be one button when it leads to one place.</li></ul>',
    caption: 'A card about one place: its photo, its name, and the one thing to do next.', kind: 'card',
  },
  tabs: {
    points: '<ul><li>Related content at one level, a tab for each: choosing one shows its panel.</li>'
      + '<li>Primary, for a page\'s main destinations; secondary, within a section.</li>'
      + '<li>A label, an icon, or both: with both, the icon sits above the label and the row is 64dp tall.</li>'
      + '<li>A badge on any tab: a count or a short text, four characters at most.</li></ul>',
    caption: 'A music library in three tabs: choose one to see its list.', kind: 'tabs',
  },
  toolbar: {
    points: '<ul><li>The actions of the current page, together in one bar.</li>'
      + '<li>Docked, full width at the bottom; or floating, a pill above the content, horizontal or vertical.</li>'
      + '<li>A FAB can sit beside it, for the one main action.</li>'
      + '<li>One tab stop: the arrow keys move between its actions.</li></ul>',
    caption: 'A note\'s formatting in a docked toolbar: turn bold or italic on and off.', kind: 'toolbar',
  },
  'navigation-rail': {
    points: '<ul><li>Three to seven destinations in a column along the side of a medium or expanded window.</li>'
      + '<li>Collapsed, the labels sit under the icons; expanded, it widens into a panel with the labels beside them.</li>'
      + '<li>A modal rail expands over the page in a dialog; a standard one takes its place in the layout.</li>'
      + '<li>A badge on any destination: a count, a short text, or a dot.</li></ul>',
    caption: 'An expanded rail beside a mail app\'s boxes: choose one to see its messages, or collapse it with its menu button.', kind: 'navigation-rail',
  },
  'navigation-drawer': {
    points: '<ul><li>The app\'s destinations in a vertical list along one edge, grouped with dividers, section labels and expandable sections.</li>'
      + '<li>Standard, inline in a wide window; or modal, over the page behind a scrim.</li>'
      + '<li>Each destination a button, or a link when it has an <code>href</code>.</li>'
      + '<li>Dense items keep long lists compact, with a 48dp target kept.</li></ul>',
    caption: 'A drawer beside a mail app\'s boxes: choose one to see its messages.', kind: 'navigation-drawer',
    // M3's navigation drawer page, read 2026-11-26: the drawer is no longer recommended; the expanded rail replaces it.
    advice: 'M3 Expressive no longer recommends the navigation drawer: an expanded <a class="text-link" href="/components/navigation-rail/">navigation rail</a> does most of the same and adapts better across window sizes. <a class="text-link" href="https://m3.material.io/components/navigation-drawer/overview">M3\'s note</a>',
  },
  'navigation-bar': {
    points: '<ul><li>The app\'s main destinations, in a row along the bottom of the window: each a button, or a link when it has an <code>href</code>.</li>'
      + '<li>The icon above its label, or beside it: <code>itemLayout: \'auto\'</code> switches at 600px wide.</li>'
      + '<li>A badge on any destination: a count, a short text, or a dot.</li>'
      + '<li>It can hide as the page scrolls down, and come back on the way up.</li></ul>',
    caption: 'Three destinations at the bottom of a music app: choose one to see its list.',
  },
};
const expressiveNote = (slug: string): string => {
  const note = NOTES[slug];
  if (!note) return '';
  return (note.advice ? `<p class="property-advice" role="note">${note.advice}</p>` : '')
    + `<section class="property-note" id="property-expressive" aria-label="Overview"><div class="property-note__body">`
    + `<div class="property-note__points">${note.points}</div>`
    // A page whose JSON declares its glance shows it as a playground; the others, their stage.
    + `<figure class="property-note__figure">${playgroundFigure(slug, 'glance') ?? `<div class="catalog-visual catalog-visual--${note.kind ?? slug} property-note__stage">${serverRender(note.stage ?? '')}</div>`}<figcaption>${note.caption}</figcaption></figure></div></section>`;
};

// Known issues, at the end of a component's Overview: what M3 recommends that material does not do yet,
// and the bugs we know of, each one sentence; an entry goes when its fix ships. All lists below were
// checked against material 3.18.6 and 3.19.0-next.5 on 2026-12-14 (source, package exports, and
// Chromium/WebKit probes). Components absent here have no tracked known issue on those releases.
// - select: https://m3.material.io/components/text-fields/specs (read 2026-12-14):
//   md.comp.{filled,outlined}-select.text-field.focus.trailing-icon.color = md.sys.color.primary,
//   md.comp.{filled,outlined}-select.menu.list-item.container.height = 48dp.
const KNOWN_ISSUES: Partial<Record<string, { missing?: string[]; bugs?: string[] }>> = {
  // Checked against material 3.18.6 and 3.19.0-next.5 on 2026-12-14.
  'app-bar': { missing: [
    'The search app bar, with a search field and elements inside and outside it.',
    'Dedicated trailing insets for filled, tonal or wide icon buttons.',
    'Hiding the bar or making its container transparent on scroll.',
    'A method to replace the image after creation and getters for subtitle text, bar type and scroll state.',
  ] },
  // Checked against material 3.18.6 and 3.19.0-next.5 on 2026-12-14.
  list: { missing: [
    'Items with a primary action and secondary actions of their own, such as a bookmark or a menu button.',
    'Expanding and collapsing an item to show the items under it.',
    'Swiping an item to reveal more actions.',
  ] },
  // Button family (checked against material 3.18.6 and 3.19.0-next.5 on 2026-12-14).
  'icon-button': { bugs: [
    'At density −3 a small icon button stays 32px tall, where M3\'s density scale gives 28dp.',
  ] },
  'button-group': { missing: ['A variant, size or width per button: every button takes the group\'s, so a wide filled action between tonal icons, as in M3\'s figures, is not possible.'] },
  // Menu (checked against material 3.18.6 and 3.19.0-next.5 on 2026-12-14).
  menu: { missing: ['An inline or static display: only one menu can be open on a page at a time, so a page cannot show several menus open side by side (this page shows each in place, never opened).'] },
  // Side sheet (checked against material 3.18.6 and 3.19.0-next.5 on 2026-12-14).
  'side-sheet': { missing: ['A back icon in the header, to go back from another region within the sheet.', 'The detached variant, with 16dp corners all round, apart from the window\'s edge.', 'A built-in row of actions at the bottom of the sheet.'] },
  // Surfaces (checked against material 3.18.6 and 3.19.0-next.5 on 2026-12-14).
  tooltip: { missing: ['A rich tooltip\'s subhead and its one or two buttons; planned for the next minor release.'], bugs: [
    'Tooltips keep their 150ms fade when the system asks for reduced motion.',
  ] },
  'bottom-sheet': { bugs: [
    'At full height the sheet reaches the top of the window, where the M3 website keeps 56dp of clearance (72dp on compact windows).',
  ] },
  // https://m3.material.io/components/dialogs/specs (read 2026-12-05): every full-screen figure has Save in the header.
  // Checked against material 3.18.6 and 3.19.0-next.5 on 2026-12-14.
  dialog: { missing: ['A full-screen dialog\'s Save in its header, after the close icon and the headline, as M3\'s figures show: material puts the actions in a bottom bar. <a href="https://github.com/floor/material/issues/981">#981</a>'] },
  // https://m3.material.io/components/time-pickers/specs ("Baseline time pickers are no longer recommended")
  // and https://m3.material.io/components/time-pickers/overview (Oct 2026 update adding scroll and updating
  // input and dial), both read 2026-12-14; scroll mode and its input are expressive in material 3.18.6 and 3.19.0-next.5.
  timepicker: { missing: [
    'The expressive dial time picker: material draws the baseline dial, which M3 no longer recommends since its October 2026 update (scroll mode and its input are already expressive).',
  ] },
  // Checked against material 3.18.6 and 3.19.0-next.5 on 2026-12-14.
  'navigation-drawer': { missing: ['M3 Expressive recommends the expanded navigation rail in its place; the drawer stays available.'] },
  // Checked against m3.material.io/components/scroll-fields/* (read 2026-12-14) on material 3.19.0-next.13.
  'scroll-fields': {
    missing: [
      'Inline ghost-text completion while typing in text-input mode (prefix typing already updates the live match before Enter).',
      'Medium preset uses 120 dp (matching M3 specs), whereas M3 guidelines list 144 dp.',
    ],
  },
};
const knownIssues = (slug: string): string => {
  const issues = KNOWN_ISSUES[slug];
  if (!issues) return '';
  const list = (title: string, items?: string[]) => items?.length ? `<h3>${title}</h3><ul>${items.map(item => `<li>${item}</li>`).join('')}</ul>` : '';
  return `<section class="property-section property-issues" aria-labelledby="property-known-issues"><div class="property-section__heading"><h2 id="property-known-issues">Known issues</h2>`
    + `<p>What M3 recommends that material does not do yet, and the bugs we know of, on material's current release.</p></div>`
    + list('Not yet in material', issues.missing) + list('Bugs', issues.bugs) + '</section>';
};

export const hasPropertyOverview = (slug: string): boolean => slug in PROPERTIES;

const LANGUAGES: Record<string, string> = Object.fromEntries(FRAMEWORKS.map(framework => [framework.id, framework.language]));
let frameworkLogos: { id: string; label: string; logo: string }[] | undefined;
// Vanilla first (shown until the reader's framework is known), then the frameworks' order, highlighted.
/**
 * A playground's codes; with option buttons (render.ts, `options`), its codes for each set of options on, the set
 * with none first (the one shown as served). `codes` makes the code with the options on as config (`loop: true`).
 */
/** The options on, among the config's own options: before its first list (a carousel's slides), where the code shows them. */
const withOptionsOn = (config: Record<string, unknown> | undefined, on: Record<string, boolean>) => {
  if (!Object.keys(on).length) return config;
  const entries = Object.entries(config ?? {});
  const at = entries.findIndex(([, value]) => Array.isArray(value));
  return Object.fromEntries(at < 0 ? [...entries, ...Object.entries(on)] : [...entries.slice(0, at), ...Object.entries(on), ...entries.slice(at)]);
};
const optionCodes = (tools: PlaygroundTools | undefined, codes: (on: Record<string, boolean>) => Partial<Record<Framework, string>>) => {
  const attributes = (tools?.options ?? []).map(option => option.attribute).sort();
  if (!attributes.length) return orderedCodes(codes({}));
  const sets = attributes.reduce<string[][]>((all, attribute) => [...all, ...all.map(set => [...set, attribute])], [[]]);
  const configKey = (attribute: string) => attribute.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
  return sets.flatMap(set => orderedCodes(codes(Object.fromEntries(set.map(attribute => [configKey(attribute), true]))))
    .map(code => ({ ...code, options: [...set].sort().join(' ') })));
};
const orderedCodes = (codes: Partial<Record<Framework, string>>) => FRAMEWORKS.flatMap(({ id }) =>
  codes[id] ? [{ framework: id, html: highlightCode(codes[id]!, LANGUAGES[id] ?? 'javascript') }] : []);
const FRAMEWORK_LOGOS = () => (frameworkLogos ??= FRAMEWORKS.map(framework => ({ id: framework.id, label: framework.label, logo: frameworkLogo(framework.id) })));

export interface PlaygroundCodeItem { framework: string; html: string; options?: string }
export interface PlaygroundCodePayload {
  slug: string;
  codeId: string;
  hash: string;
  url: string;
  json: string;
  frameworks: string[];
  codes: PlaygroundCodeItem[];
  /** The element specs of the factories the JavaScript code names, so its edits apply (factory-edit.ts). */
  metas: Record<string, ElementMeta>;
}
const playgroundCodeStore = new Map<string, Map<string, PlaygroundCodePayload>>();
const codeIdSlug = (raw: string) => raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** Each `createX(` the JavaScript code calls, with its element's spec: what reading that code as data needs. */
const factoryMetas = (codes: PlaygroundCodeItem[]): Record<string, ElementMeta> => {
  const vanilla = codes.find(code => code.framework === 'vanilla');
  if (!vanilla) return {};
  const byFactory = new Map(Object.entries(components).map(([slug, component]) => [component.factory, slug]));
  const metas: Record<string, ElementMeta> = {};
  for (const [, factory] of vanilla.html.replace(/<[^>]+>/g, '').matchAll(/\b(create[A-Z]\w*)\s*\(/g)) {
    const slug = byFactory.get(factory!);
    const meta = slug ? elementMeta(slug) : null;
    if (meta) metas[factory!] = meta;
  }
  return metas;
};
const registerPlaygroundCode = (slug: string, rawCodeId: string, codes: PlaygroundCodeItem[]): PlaygroundCodePayload => {
  const codeId = codeIdSlug(rawCodeId);
  const metas = factoryMetas(codes);
  const json = JSON.stringify({ codes, metas });
  const hash = createHash('sha256').update(json).digest('hex').slice(0, 10);
  const url = `/api/playground-code/${slug}/${codeId}.${hash}.json`;
  const frameworks = [...new Set(codes.map(code => code.framework))];
  const entry: PlaygroundCodePayload = { slug, codeId, hash, url, json, frameworks, codes, metas };
  let byId = playgroundCodeStore.get(slug);
  if (!byId) playgroundCodeStore.set(slug, byId = new Map());
  byId.set(codeId, entry);
  return entry;
};

/** Resolve a playground code payload by slug and code id; null when unknown. */
export function playgroundCodePayload(slug: string, codeId: string): PlaygroundCodePayload | null {
  if (!PROPERTIES[slug] && !existsSync(resolve(OVERVIEW, `${slug}.json`))) return null;
  if (!playgroundCodeStore.get(slug)?.has(codeId)) {
    playgroundHero(slug);
    if (PROPERTIES[slug]) propertyOverview(slug, { playground: '', develop: `/components/${slug}/develop/`, codeIcon: '', playIcon: '' }, slug);
  }
  return playgroundCodeStore.get(slug)?.get(codeId) ?? null;
}

/** The Overview's sections and its On this page entries, for a component with properties. */
export function propertyOverview(slug: string, links: { playground: string; develop: string; codeIcon: string; playIcon: string }, name: string) {
  const sections = PROPERTIES[slug]!;
  const html = sections.map(section => {
    const id = `property-${section.key}`;
    const name = (value: PropertySection['values'][number]) => value.name ?? value.label.charAt(0).toUpperCase() + value.label.slice(1);
    const figure = (value: PropertySection['values'][number], index: number) => `<figure class="property-value">${value.markup}<figcaption><span class="property-number" aria-hidden="true">${index + 1}</span><span class="sr-only">${escape(value.name ?? value.label)}</span></figcaption></figure>`;
    const stage = section.apart
      ? renderPlaygrounds({
        id, slug, row: section.row, tools: section.tools, frameworks: FRAMEWORK_LOGOS(),
        values: section.set ? (() => {
          const codes = optionCodes(section.tools, on => codesOf(slug, { items: section.values.flatMap(value => (value.items ?? [{ label: value.label, config: value.config ?? {}, slug: value.slug }]).map(item => ({ ...item, config: withOptionsOn(item.config, on)! }))) }));
          const payload = codes.length ? registerPlaygroundCode(slug, `${id}-set-code`, codes) : null;
          return [{
            key: 'set', name: `${section.title.toLowerCase()} ${slug}`,
            figure: `<div class="playground__set${section.stack ? ' playground__set--stack' : ''}${section.pairs ? ' playground__set--pairs' : ''}${section.quads ? ' playground__set--quads' : ''}" data-playground-set>${section.single ? section.values[0]!.markup : section.values.map(figure).join('')}</div>`,
            codeUrl: payload?.url,
            codeFrameworks: payload?.frameworks,
            developHref: links.develop,
          }];
        })() : section.values.map((value, index) => {
          const codes = optionCodes({ ...section.tools, ...value.tools }, on => codesOf(slug, Object.keys(on).length ? { ...value, config: withOptionsOn(value.config, on) } : value));
          const payload = codes.length ? registerPlaygroundCode(slug, `${id}-${value.label}-code`, codes) : null;
          return {
            key: value.label, name: `${name(value).toLowerCase()} ${slug}`, figure: section.single ? value.markup : figure(value, index), tools: value.tools,
            codeUrl: payload?.url,
            codeFrameworks: payload?.frameworks,
            developHref: links.develop,
          };
        }),
      })
      : `<div class="catalog-visual catalog-visual--${slug} property-stage${section.stack ? ' property-stage--stack' : ''}${section.menus ? ' property-stage--menus' : ''}">`
      // Inline PROPERTIES sections (not backed by data/overview/*.json, so they bypass valueFigure)
      // still need serverRender; as M3's figures: a number under each value, and a legend below the stage.
      + serverRender(section.anatomy || section.single ? section.values.map(value => value.markup).join('')
        : section.values.map(figure).join('')) + `</div>`;
    const legend = section.single ? '' : section.anatomy
      ? `<ol class="property-legend">${section.anatomy.map((part, index) => `<li><span class="property-number" aria-hidden="true">${index + 1}</span>${escape(part)}</li>`).join('')}</ol>`
      : `<ol class="property-legend">${section.values.map((value, index) => `<li><span class="property-number" aria-hidden="true">${index + 1}</span>${escape(name(value))}</li>`).join('')}</ol>`;
    return `<section class="property-section" aria-labelledby="${id}"><div class="property-section__heading"><div><h2 id="${id}">${escape(section.title)}</h2><p>${section.textHtml ?? escape(section.text)}</p></div></div>${stage}${legend}</section>`;
  }).join('');
  const note = expressiveNote(slug);
  const issues = knownIssues(slug);
  const endNote = NOTES[slug]?.endNote;
  const end = endNote ? `<p role="note">${endNote}</p>` : '';
  return { html: withDays(`<div class="property-sections">${note}${html}${issues}${end}</div>`), toc: [...sections.map(section => ({ id: `property-${section.key}`, title: section.title })), ...(issues ? [{ id: 'property-known-issues', title: 'Known issues' }] : [])] };
}
