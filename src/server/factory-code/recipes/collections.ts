// What holds several alike: a list and its rows, destinations, tabs, chips, segments, a menu's choices.
import type { Element } from '../../authored-html';
import type { Options, Value } from '../values';
import { attr, first, flag, has, icon, isElement, items, own, slotted, wordsOf, type Maker, type Recipe } from './shared';

/** What stands at an item's side: an icon, a photo, a text, or a control of its own. */
const side = (item: Element, at: 'leading' | 'trailing', maker: Maker): Value | undefined => {
  const control = slotted(item, at);
  if (control.length) return { type: 'control', content: maker.one(control, 'control') };
  for (const type of ['icon', 'text', 'avatar', 'image']) {
    const content = attr(item, `${at}-${type}`);
    if (content === undefined) continue;
    return type === 'image' ? { type, content: maker.one([{ tag: 'img', attrs: [['src', content], ['alt', '']], children: [] }], 'image') }
      : { type, content: maker.value(content), ...flag(item, `${at}-${type}-directional`, 'directional') };
  }
  return undefined;
};
/** A list's row, as its factory takes it. */
export const listItem = (item: Element, maker: Maker): Options => {
  const kind = attr(item, 'kind'), id = attr(item, 'value') ?? attr(item, 'data-for');
  return { ...(kind ? { kind } : {}), ...(id ? { id } : {}), headline: attr(item, 'headline') ?? wordsOf(item), overline: attr(item, 'overline'), supportingText: attr(item, 'supporting-text'),
    leading: side(item, 'leading', maker), trailing: side(item, 'trailing', maker), ...flag(item, 'inset'), ...flag(item, 'disabled'), ...flag(item, 'selected'), ...maker.facts(item) };
};
/** A bar's or a rail's destinations. */
const destinations = (element: Element, maker: Maker) => items(element, `${element.tag}-item`, item => {
  const id = attr(item, 'value') ?? wordsOf(item);
  return { id, label: attr(item, 'label') ?? wordsOf(item), ...icon(item, maker), ...icon(item, maker, 'selected-icon', 'activeIcon'), badge: attr(item, 'badge') || (has(item, 'badge') ? true : undefined), badgeLabel: attr(item, 'badge-label'),
    ...flag(item, 'disabled'), ...(id === attr(element, 'value') ? { active: true } : {}), ...maker.facts(item) };
});
/** A menu's choices, a line between two groups. */
export const choices = (element: Element, maker: Maker) => items(element, 'm-menu-item', item => has(item, 'divider') ? { type: 'divider' } : {
  id: attr(item, 'value') ?? wordsOf(item), text: attr(item, 'label') ?? wordsOf(item), ...icon(item, maker), ...icon(item, maker, 'trailing-icon', 'trailingIcon'),
  shortcut: attr(item, 'shortcut'), supportingText: attr(item, 'supporting-text'), ...flag(item, 'disabled') });
const chosen = (element: Element, item: Element, value: string): Options => has(item, 'selected') || (attr(element, 'value') ?? '').split(',').includes(value) ? { selected: true } : {};

export const COLLECTIONS: Record<string, Recipe> = {
  'm-list': { factory: 'createList', make(element, maker) {
    const { selection = 'single', selectedValue, ...options } = own(element, maker);
    return { options: { ...options, ...(selection === 'none' ? { trackSelection: false } : { trackSelection: true, multiSelect: selection === 'multiple' }), ...(selectedValue ? { initialSelection: [selectedValue] } : {}),
      items: items(element, 'm-list-item', item => listItem(item, maker)) } };
  } },
  'm-navigation-bar': { factory: 'createNavigationBar', make: (element, maker) => ({ options: { ...own(element, maker, { value: '' }), items: destinations(element, maker) } }) },
  'm-navigation-rail': { factory: 'createNavigationRail', make(element, maker) {
    const options = own(element, maker, { value: '', 'no-toggle': '' }), header = slotted(element, 'header');
    return { options: { ...options, ...(has(element, 'no-toggle') ? { showToggle: false } : {}), ...(header.length ? { header: maker.one(header, 'header') } : {}), items: destinations(element, maker) } };
  } },
  'm-navigation-drawer': { factory: 'createDrawer', root: 'mtrl-drawer', make(element, maker) {
    const { modal, width, ...options } = own(element, maker, { value: '' });
    return { options: { variant: modal ? 'modal' : 'standard', ...options, ...(width === undefined ? {} : { width: /^\d+$/.test(String(width)) ? Number(width) : width }), items: items(element, 'm-navigation-drawer-item', item => {
      const type = attr(item, 'type'), id = attr(item, 'value') ?? wordsOf(item);
      return type === 'divider' ? { type } : type === 'section' ? { type, label: attr(item, 'label') ?? wordsOf(item) }
        : { id, label: attr(item, 'label') ?? wordsOf(item), ...icon(item, maker), ...icon(item, maker, 'selected-icon', 'activeIcon'), badge: attr(item, 'badge'), ...flag(item, 'disabled'), ...(id === attr(element, 'value') ? { active: true } : {}) };
    }) } };
  } },
  'm-tabs': { factory: 'createTabs', make: (element, maker) => ({ options: { ...own(element, maker, { value: '' }), tabs: items(element, 'm-tab', item => {
    const text = attr(item, 'label') ?? wordsOf(item), value = attr(item, 'value') ?? text;
    return { text, value, ...icon(item, maker), ariaLabel: attr(item, 'aria-label'), badge: attr(item, 'badge'), ...flag(item, 'disabled'), ...(value === attr(element, 'value') ? { state: 'active' } : {}) };
  }) } }) },
  'm-chips': { factory: 'createChips', make(element, maker) {
    const { ariaLabel, ...options } = own(element, maker, { selection: '', value: '' }), filters = element.children.some(item => isElement(item) && (attr(item, 'variant') ?? 'filter') === 'filter');
    return { options: { ...options, ...(filters ? { multiSelect: attr(element, 'selection') !== 'single' } : {}), chips: items(element, 'm-chip', item => {
      const label = attr(item, 'label') ?? wordsOf(item), value = attr(item, 'value') ?? label;
      return { type: attr(item, 'variant') ?? 'filter', label, value, ...icon(item, maker, 'icon', 'leadingIcon'), ...icon(item, maker, 'trailing-icon', 'trailingIcon'), avatar: attr(item, 'avatar'), removeLabel: attr(item, 'remove-label'),
        ...flag(item, 'disabled'), ...flag(item, 'elevated'), ...chosen(element, item, value) };
    }) }, ...(ariaLabel ? { then: [["$.element.setAttribute('aria-label', #);", ariaLabel]] } : {}) };
  } },
  'm-button-group': { factory: 'createButtonGroup', make: (element, maker) => ({ options: { ...own(element, maker, { value: '' }), buttons: items(element, 'm-button-group-item', (item, index) => {
    const text = attr(item, 'label') ?? wordsOf(item), ariaLabel = attr(item, 'aria-label'), value = attr(item, 'value') ?? (text || ariaLabel || String(index));
    return { value, ...(text ? { text } : {}), ...icon(item, maker), ...icon(item, maker, 'selected-icon', 'selectedIcon'), ariaLabel, ...flag(item, 'disabled'), ...chosen(element, item, value) };
  }) } }) },
  'm-segmented-button': { factory: 'createSegmentedButton', from: 'material/components/segmented-button', make(element, maker) {
    const { ariaLabel, ...options } = own(element, maker, { value: '' });
    return { options: { ...options, ariaLabel, segments: items(element, 'm-segment', item => {
      const text = attr(item, 'label') ?? wordsOf(item), value = attr(item, 'value') ?? text;
      return { value, ...(text ? { text } : {}), ...icon(item, maker), ariaLabel: attr(item, 'aria-label'), ...flag(item, 'disabled'), ...chosen(element, item, value) };
    }) } };
  } },
  'm-carousel': { factory: 'createCarousel', make: (element, maker) => ({ options: { ...own(element, maker, { 'no-snap': '' }), ...(has(element, 'no-snap') ? { snap: false } : {}), slides: items(element, 'm-carousel-item', item => ({
    image: attr(item, 'src'), alt: attr(item, 'alt'), title: attr(item, 'headline') ?? (wordsOf(item) || undefined), description: attr(item, 'description') })) } }) },
  'm-fab-menu': { factory: 'createFabMenu', make(element, maker) {
    return { options: { ...first(own(element, maker, { open: '' }), 'icon', 'ariaLabel'), items: items(element, 'm-fab-menu-item', item => ({ id: attr(item, 'value') ?? wordsOf(item), text: attr(item, 'label') ?? wordsOf(item), ...icon(item, maker) })) },
      ...(has(element, 'open') ? { shown: ['open'] } : {}) };
  } },
  'm-menu': { factory: 'createMenu', floats: true, make(element, maker) {
    const { noCloseOnSelect, anchor, ...options } = own(element, maker, { open: '', 'no-ripple': '', 'aria-label': 'ariaLabel' });
    // One menu for many rows has its opener from the script, at each press.
    return { options: { opener: anchor ? maker.byId(anchor as string) : undefined, ...options, ...(noCloseOnSelect ? { closeOnSelect: false } : {}), items: choices(element, maker) }, ...(has(element, 'open') ? { shown: ['open'] } : {}) };
  } },
};
