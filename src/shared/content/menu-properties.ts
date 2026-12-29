// The menu's Overview values (the owner's reference, M3's figures, 2026-11-26): each value's items, config,
// selected item and the control that opens it. The server writes their code and their figure from them
// (src/server/component-properties.ts); the browser builds the figure (src/client/catalog/menu.ts).
import type { MenuConfig } from 'material/components/menu';
import { symbols } from '../icons';

export type Item = Exclude<NonNullable<MenuConfig['items']>[number], { type: 'divider' } | { type: 'gap' } | { type: 'section-label' }>;
export type Entries = NonNullable<MenuConfig['items']>;
const item = (text: string, extra: Partial<Item> = {}): Item => ({ id: text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), text, ...extra }) as Item;
// How a document is worked on: Editing is chosen, and Download opens a submenu.
const vertical = (between: 'gap' | 'divider'): Entries => [item('Viewing', { icon: symbols.visibility }), item('Commenting', { icon: symbols.chat, shortcut: '⌘M' }),
  item('Editing', { icon: symbols.edit }), { type: between }, item('Download', { icon: symbols.download, hasSubmenu: true, submenu: [item('PDF'), item('Plain text')] })] as Entries;
const baseline: Entries = [item('Font', { hasSubmenu: true, submenu: [item('Roboto'), item('Google Sans')] }), item('Body text', { supportingText: 'Roboto, 16' }),
  item('Heading'), { type: 'divider' }, item('Paste as', { icon: symbols.contentPaste, hasSubmenu: true, submenu: [item('Plain text'), item('Quote')] })] as Entries;
const standard: Entries = [item('Refresh'), item('Settings'), item('Help'), item('Send feedback')];
const grouped: Entries = [item('Preview', { icon: symbols.visibility }), item('Copy link', { icon: symbols.link, shortcut: '⌘C' }), item('Send now', { icon: symbols.check }),
  { type: 'gap' }, item('Send as', { icon: symbols.person, hasSubmenu: true, submenu: [item('Ada Vale'), item('The team')] }), item('Settings', { icon: symbols.settings })] as Entries;
// The apps' menus (src/server/menu-screens.ts): what each choice does is in src/client/catalog/menu-app.ts.
const photo: Entries = [item('Rotate', { icon: symbols.screenRotation }), item('Black and white', { id: 'mono', icon: symbols.gradient }), item('Brighten', { id: 'bright', icon: symbols.lightMode }), { type: 'divider' }, item('Delete', { icon: symbols.delete })] as Entries;
const songs: Entries = [item('Recently added', { id: 'added', icon: symbols.schedule }), item('Title', { icon: symbols.musicNote }), item('Artist', { icon: symbols.person }), item('Longest first', { id: 'longest', icon: symbols.timer })] as Entries;
const chat: Entries = [item('Photo', { icon: symbols.image }), item('Location', { id: 'place', icon: symbols.explore }), item('File', { icon: symbols.article })] as Entries;
const file: Entries = [item('Star', { icon: symbols.star }), item('Duplicate', { icon: symbols.contentCopy }), item('Move to the top', { id: 'top', icon: symbols.arrowUpward }), { type: 'divider' }, item('Delete', { icon: symbols.delete })] as Entries;
// As M3's submenu figure: a document's Format menu, Line & paragraph spacing open beside its item.
const format: Entries = [item('Text', { icon: symbols.bold, hasSubmenu: true, submenu: [item('Bold', { shortcut: '⌘B' }), item('Italic', { shortcut: '⌘I' }), item('Underline', { shortcut: '⌘U' }), item('Strikethrough', { shortcut: '⌘⇧X' }), { type: 'divider' }, item('Superscript'), item('Subscript')] as never }), item('Align & indent', { icon: symbols.formatIndentIncrease, hasSubmenu: true, submenu: [item('Left'), item('Centre'), item('Right'), item('Justified'), { type: 'divider' }, item('Increase indent'), item('Decrease indent')] as never }),
  item('Line & paragraph spacing', { icon: symbols.formatLineSpacing, hasSubmenu: true, submenu: [item('Single'), item('1.15'), item('Double'), item('Custom: 1.2', { icon: symbols.check }), { type: 'divider' },
    item('Add space before paragraph'), item('Add space after paragraph'), { type: 'divider' }, item('Custom spacing…', { shortcut: '⌘/' })] as never }),
  { type: 'divider' }, item('Table', { icon: symbols.table, hasSubmenu: true, submenu: [item('Insert row above'), item('Insert row below'), item('Insert column left'), item('Insert column right'), { type: 'divider' }, item('Delete row'), item('Delete column')] as never }), item('Image', { icon: symbols.image, hasSubmenu: true, submenu: [item('Crop'), item('Replace'), item('Reset'), { type: 'divider' }, item('Alt text…')] as never }),
  item('Borders & lines', { icon: symbols.borderStyle, hasSubmenu: true, submenu: [item('Border colour'), item('Border weight'), item('Border dash'), { type: 'divider' }, item('Line start'), item('Line end')] as never }), { type: 'divider' },
  item('Format options', { icon: symbols.formatPaint, hasSubmenu: true, submenu: [item('Size & rotation'), item('Position'), item('Recolour'), item('Adjustments'), { type: 'divider' }, item('Drop shadow'), item('Reflection')] as never }), item('Clear formatting', { icon: symbols.formatClear, shortcut: '⌘\\' })] as Entries;
export type Trigger = 'button' | 'icon' | 'split' | 'format' | 'photo' | 'sort' | 'add' | 'file';
/** A figure's scene: what opens the menu and stands around it, the item selected, the submenu open. */
export interface MenuScene { kind?: Trigger | 'app'; selected?: string; submenu?: string }
/** Each figure: the menu's config, items, selected item and the control that opens it; what is its button's own (`opener`); the app it is shown in, if it is in one. */
export const MENU_PROPERTIES: Record<string, { config?: Partial<MenuConfig>; entries: Entries; selected?: string; trigger?: Trigger; submenu?: string; opener?: Record<string, unknown>; app?: 'photo' | 'songs' | 'chat' | 'files' }> = {
  submenu: { entries: format, trigger: 'format', submenu: 'line-paragraph-spacing', selected: 'line-paragraph-spacing' },
  'variant-gap': { entries: vertical('gap'), selected: 'editing' }, 'variant-divider': { entries: vertical('divider'), selected: 'editing' },
  'variant-baseline': { config: { variant: 'baseline' }, entries: baseline, selected: 'body-text', opener: { text: 'Text', icon: symbols.textFields } },
  'layout-standard': { config: { position: 'bottom-end' }, entries: standard, trigger: 'icon' },
  'layout-grouped': { config: { position: 'bottom-end' }, entries: grouped, selected: 'send-now', trigger: 'split' },
  'color-standard': { config: { color: 'standard' }, entries: vertical('gap'), selected: 'editing' }, 'color-vibrant': { config: { color: 'vibrant' }, entries: vertical('gap'), selected: 'editing' },
  'density-default': { entries: vertical('divider') }, 'density-dense': { config: { dense: true }, entries: vertical('divider') },
  hero: { config: { position: 'bottom-end' }, entries: photo, trigger: 'photo', app: 'photo' },
  glance: { config: { position: 'bottom-end' }, entries: file, trigger: 'file', app: 'files' },
  'placement-above': { config: { position: 'top-start' }, entries: chat, trigger: 'add', app: 'chat' }, 'placement-below': { config: { position: 'bottom-end' }, entries: songs, selected: 'added', trigger: 'sort', app: 'songs' },
};
/** Each opener as the code's trigger; the split button holds its own menu. */
export const MENU_TRIGGERS: Record<Exclude<Trigger, 'split'>, Record<string, unknown>> = {
  button: { text: 'Mode', icon: symbols.edit, variant: 'tonal' },
  format: { text: 'Format', variant: 'text' },
  icon: { component: 'icon-button', icon: symbols.moreVert, ariaLabel: 'More options', variant: 'tonal' },
  photo: { component: 'icon-button', icon: symbols.moreVert, ariaLabel: 'Photo options', variant: 'standard' },
  sort: { component: 'icon-button', icon: symbols.filterList, ariaLabel: 'Sort', variant: 'standard' },
  add: { component: 'icon-button', icon: symbols.add, ariaLabel: 'Add to the message', variant: 'tonal' },
  file: { component: 'icon-button', icon: symbols.moreVert, ariaLabel: 'File options', variant: 'standard' },
};
export const MENU_SPLIT = { text: 'Send', icon: symbols.send, trailingLabel: 'More ways to send', variant: 'tonal' } as const;

