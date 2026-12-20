// The menu's Overview values (the owner's reference, M3's figures, 2026-11-26): each value's items, config,
// selected item and the control that opens it. The server writes their code and their figure from them
// (src/server/component-properties.ts); the browser builds the figure (src/client/catalog/menu.ts).
import type { MenuConfig } from 'material/components/menu';
import { symbols } from '../icons';

export type Item = Exclude<NonNullable<MenuConfig['items']>[number], { type: 'divider' } | { type: 'gap' } | { type: 'section-label' }>;
export type Entries = NonNullable<MenuConfig['items']>;
const item = (text: string, extra: Partial<Item> = {}): Item => ({ id: text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), text, ...extra }) as Item;
const sub = [item('Sub item 1'), item('Sub item 2')];
// As M3's figures (the owner's reference, 2026-11-26): items 1 to 4, the third selected, the fourth opening a submenu.
const vertical = (between: 'gap' | 'divider'): Entries => [item('Item 1', { icon: symbols.visibility }), item('Item 2', { icon: symbols.contentCopy, shortcut: '⌘C' }),
  item('Item 3', { icon: symbols.edit }), { type: between }, item('Item 4', { icon: symbols.cloud, hasSubmenu: true, submenu: sub })] as Entries;
const baseline: Entries = [item('Menu item', { hasSubmenu: true, submenu: sub }), item('Selected item', { supportingText: 'Supporting text' }),
  item('Plain item'), { type: 'divider' }, item('Cut', { icon: symbols.contentCut, hasSubmenu: true, submenu: sub })] as Entries;
const horizontal: Entries = [item('Cut', { icon: symbols.contentCut }), item('Copy', { icon: symbols.contentCopy }), item('Paste', { icon: symbols.contentPaste }), item('Share', { icon: symbols.share })];
const standard: Entries = [item('Refresh'), item('Settings'), item('Help'), item('More')];
const grouped: Entries = [item('Item 1', { icon: symbols.visibility }), item('Item 2', { icon: symbols.contentCopy, shortcut: '⌘C' }), item('Item 3', { icon: symbols.check }),
  { type: 'gap' }, item('Item 4', { icon: symbols.person, hasSubmenu: true, submenu: sub }), item('Item 5', { icon: symbols.settings })] as Entries;
// The glance, as M3's figure: an editor's FAB opens Undo and Redo (nothing to redo yet), then Cut, Copy, Paste.
const editor: Entries = [item('Undo', { icon: symbols.undo }), item('Redo', { icon: symbols.redo, disabled: true }), { type: 'gap' },
  item('Cut', { icon: symbols.contentCut }), item('Copy', { icon: symbols.contentCopy }), item('Paste', { icon: symbols.contentPaste })] as Entries;
// As M3's submenu figure: a document's Format menu, Line & paragraph spacing open beside its item.
const format: Entries = [item('Text', { icon: symbols.bold, hasSubmenu: true, submenu: [item('Bold', { shortcut: '⌘B' }), item('Italic', { shortcut: '⌘I' }), item('Underline', { shortcut: '⌘U' }), item('Strikethrough', { shortcut: '⌘⇧X' }), { type: 'divider' }, item('Superscript'), item('Subscript')] as never }), item('Align & indent', { icon: symbols.formatIndentIncrease, hasSubmenu: true, submenu: [item('Left'), item('Centre'), item('Right'), item('Justified'), { type: 'divider' }, item('Increase indent'), item('Decrease indent')] as never }),
  item('Line & paragraph spacing', { icon: symbols.formatLineSpacing, hasSubmenu: true, submenu: [item('Single'), item('1.15'), item('Double'), item('Custom: 1.2', { icon: symbols.check }), { type: 'divider' },
    item('Add space before paragraph'), item('Add space after paragraph'), { type: 'divider' }, item('Custom spacing…', { shortcut: '⌘/' })] as never }),
  { type: 'divider' }, item('Table', { icon: symbols.table, hasSubmenu: true, submenu: [item('Insert row above'), item('Insert row below'), item('Insert column left'), item('Insert column right'), { type: 'divider' }, item('Delete row'), item('Delete column')] as never }), item('Image', { icon: symbols.image, hasSubmenu: true, submenu: [item('Crop'), item('Replace'), item('Reset'), { type: 'divider' }, item('Alt text…')] as never }),
  item('Borders & lines', { icon: symbols.borderStyle, hasSubmenu: true, submenu: [item('Border colour'), item('Border weight'), item('Border dash'), { type: 'divider' }, item('Line start'), item('Line end')] as never }), { type: 'divider' },
  item('Format options', { icon: symbols.formatPaint, hasSubmenu: true, submenu: [item('Size & rotation'), item('Position'), item('Recolour'), item('Adjustments'), { type: 'divider' }, item('Drop shadow'), item('Reflection')] as never }), item('Clear formatting', { icon: symbols.formatClear, shortcut: '⌘\\' })] as Entries;
const photo: Entries = [item('Share', { icon: symbols.share }), item('Download', { icon: symbols.download }), item('Copy link', { icon: symbols.link }), { type: 'divider' }, item('Delete', { icon: symbols.delete })] as Entries;
export type Trigger = 'button' | 'icon' | 'split' | 'photo' | 'fab' | 'format';
/** A figure's scene: what opens the menu and stands around it, the item selected, the submenu open. */
export interface MenuScene { kind?: Trigger; selected?: string; submenu?: string }
/** Each figure: the menu's config, items, selected item and the control that opens it. */
export const MENU_PROPERTIES: Record<string, { config?: Partial<MenuConfig>; entries: Entries; selected?: string; trigger?: Trigger; submenu?: string }> = {
  submenu: { entries: format, trigger: 'format', submenu: 'line-paragraph-spacing', selected: 'line-paragraph-spacing' },
  'variant-gap': { entries: vertical('gap'), selected: 'item-3' }, 'variant-divider': { entries: vertical('divider'), selected: 'item-3' },
  'variant-baseline': { config: { variant: 'baseline' }, entries: baseline, selected: 'selected-item' },
  'layout-standard': { config: { position: 'bottom-end' }, entries: standard, trigger: 'icon' },
  // The horizontal variant (material 3.20): icon-only items in a row.
  'layout-horizontal': { config: { position: 'bottom-end', variant: 'horizontal' }, entries: horizontal, trigger: 'icon' }, 'layout-grouped': { config: { position: 'bottom-end' }, entries: grouped, selected: 'item-3', trigger: 'split' },
  'color-standard': { config: { color: 'standard' }, entries: vertical('gap'), selected: 'item-3' }, 'color-vibrant': { config: { color: 'vibrant' }, entries: vertical('gap'), selected: 'item-3' },
  'density-default': { entries: vertical('divider') }, 'density-dense': { config: { dense: true }, entries: vertical('divider') },
  glance: { config: { position: 'left-end' }, entries: editor, trigger: 'fab' },
  hero: { config: { position: 'bottom-end' }, entries: photo, trigger: 'photo' },
};
/** Each opener as the code's trigger; the split button holds its own menu. */
export const MENU_TRIGGERS: Record<Exclude<Trigger, 'split'>, Record<string, unknown>> = {
  button: { text: 'Edit', icon: symbols.edit, variant: 'tonal' },
  format: { text: 'Format', variant: 'text' },
  icon: { component: 'icon-button', icon: symbols.moreVert, ariaLabel: 'More options', variant: 'tonal' },
  photo: { component: 'icon-button', icon: symbols.moreVert, ariaLabel: 'Photo options', variant: 'standard' },
  fab: { component: 'fab', icon: symbols.edit, ariaLabel: 'Edit', variant: 'primary-container', size: 'medium' },
};
export const MENU_SPLIT = { text: 'Label', icon: symbols.edit, trailingLabel: 'More options', variant: 'tonal' } as const;

