// What the scene stands in or on: the scaffold, its bars, a card, a toolbar, and what opens over them.
import type { Element } from '../../authored-html';
import { unescape } from '../../authored-html';
import type { Options, Value } from '../values';
import { COLLECTIONS } from './collections';
import { attr, camel, has, isElement, NoFactoryYet, off, own, slotted, unslotted, wordsOf, type Recipe } from './shared';

const card: Recipe = { factory: 'createCard', make(element, maker) {
  const { headline, subhead = slotted(element, 'subhead').map(wordsOf)[0], headingLevel, ariaLabel, actionsAlign, ...rest } = own(element, maker);
  const [media] = slotted(element, 'media'), actions = slotted(element, 'actions'), body = unslotted(element);
  if (['avatar', 'header-action', 'header-icon', 'headline'].some(slot => slotted(element, slot).length)) throw new NoFactoryYet('m-card: a header of its own');
  const lone = body.length === 1 && isElement(body[0]!) && body[0].tag === 'p' && !body[0].attrs.length ? wordsOf(body[0]) : undefined;
  // What it holds is named by its own class's last word.
  const name = body.length === 1 && isElement(body[0]!) ? camel((attr(body[0], 'class') ?? 'content').split(' ')[0]!.split('__').at(-1)!) : 'content';
  return { options: { ...rest, ...(ariaLabel ? { aria: { label: ariaLabel } } : {}),
    ...(headline || subhead ? { header: { title: headline, subtitle: subhead, headingLevel } } : {}),
    ...(media ? { media: media.tag === 'img' ? { src: attr(media, 'src')!, alt: attr(media, 'alt') ?? '' } : { element: maker.one([media], 'media') } } : {}),
    ...(body.length ? { content: lone ? { text: lone } : { children: [maker.one(body, name)] } } : {}),
    ...(actions.length ? { actions: { actions: maker.placed(actions), align: actionsAlign ?? 'end' } } : {}) } };
} };

/** A sheet: modal or beside the page, its title, and what it holds as one element. */
const sheet = (factory: string): Recipe => ({ factory, make(element, maker) {
  const { modal, headline, variant, ...rest } = off(own(element, maker, { variant: 'variant', 'aria-label': 'ariaLabel', open: '', expanded: '' }), ['noDragHandle', 'dragHandle'], ['noCloseButton', 'closeButton'], ['noCloseOnScrimClick', 'closeOnScrimClick'], ['noCloseOnEscape', 'closeOnEscape']);
  return { options: { variant: modal || variant === 'modal' ? 'modal' : 'standard', title: headline, ...rest, content: maker.one(unslotted(element), 'content') },
    ...(has(element, 'expanded') ? { shown: ['open', 'expand'] } : has(element, 'open') ? { shown: ['open'] } : {}) };
} });

const NUMBERS = new Set(['two-pane-min-width', 'fixed-pane-width', 'pane-width', 'extra-width']);
const REGIONS = ['top', 'leading', 'top-rail', 'bottom-rail', 'trailing', 'bottom'];
const scaffold: Recipe = { factory: 'createScaffold', from: 'material/components/scaffold', classless: true, make(element, maker) {
  const settings: Options = {}, labels: Options = {}, panes: Options = {}, regions: Options = {}, then: [string, Value][] = [];
  for (const [name, raw] of element.attrs) {
    if (/^(slot|class|style|id|hidden|data-.*)$/.test(name) || (name === 'navigation' && raw === 'auto')) continue;
    if (name === 'pane-bars') { settings.paneBars = raw!.split(' '); continue; }
    const value = raw === null ? true : NUMBERS.has(name) ? Number(raw) : unescape(raw);
    if (name.endsWith('-label') && name !== 'handle-label') labels[camel(name.slice(0, -6))] = value; else settings[camel(name)] = value;
  }
  // Two in the same place stand together: a bar with its tabs under it.
  const slots = new Map<string, Element[]>();
  for (const child of element.children) if (isElement(child)) { const slot = attr(child, 'slot') ?? 'main'; slots.set(slot, [...slots.get(slot) ?? [], child]); }
  // The bar and the rail of one list of destinations: material mounts the one its width asks for. A script that takes them
  // has them both, as they are.
  const [rail] = slots.get('leading') ?? [];
  if (attr(element, 'navigation') === 'auto' && rail && ![rail, ...slots.get('bottom') ?? []].some(maker.isNamed)) {
    maker.take('createAdaptiveNavigation', 'material/components/scaffold/navigation');
    then.push(['createAdaptiveNavigation($, #);', COLLECTIONS['m-navigation-rail']!.make(rail, maker).options]);
    slots.delete('leading');
    slots.delete('bottom');
  }
  for (const [slot, children] of slots) {
    // A pane's own bar, above it or below it.
    const bar = /^(\w+)-(top|bottom)$/.exec(slot);
    if (bar) { then.push([`$.setPaneBar('${bar[1]}', '${bar[2]}', #);`, maker.one(children, camel(slot))]); continue; }
    // The scaffold places a bar that is its own child: under one of the page's, the bar is told.
    const attrs: [string, Value | null][] = children.some(child => child.tag === 'm-app-bar') ? [['style', '--mtrl-top-app-bar-position: relative']] : [];
    (REGIONS.includes(slot) ? regions : panes)[camel(slot)] = maker.one(children, camel(slot), attrs);
  }
  return { options: { ...settings, ...regions, panes, ...(Object.keys(labels).length ? { labels } : {}) }, then };
} };

const appBar: Recipe = { factory: 'createTopAppBar', root: 'mtrl-top-app-bar', make(element, maker) {
  const options = own(element, maker, { 'no-scroll': '', 'no-compress': '', 'scroll-target': '' }), target = attr(element, 'scroll-target');
  if (slotted(element, 'image').length) throw new NoFactoryYet('m-app-bar: an image');
  const buttons = (slot: 'leading' | 'trailing', method: string) => slotted(element, slot).map((child): [string, Value] => [`$.${method}(#);`, maker.one([child], slot)]);
  return { options: { ...options, ...(has(element, 'no-scroll') ? { scrollable: false } : {}), ...(has(element, 'no-compress') ? { compressible: false } : {}), ...(target ? { scrollTarget: `#${target}` } : {}) }, then: [...buttons('leading', 'addLeadingElement'), ...buttons('trailing', 'addTrailingElement')] };
} };

export const CONTAINERS: Record<string, Recipe> = {
  'm-scaffold': scaffold,
  'm-app-bar': appBar,
  'm-card': card,
  'm-bottom-sheet': sheet('createBottomSheet'),
  'm-side-sheet': sheet('createSideSheet'),
  'm-toolbar': { factory: 'createToolbar', make(element, maker) {
    const fab = slotted(element, 'fab');
    if (slotted(element, 'overflow').length) throw new NoFactoryYet('m-toolbar: more in a menu');
    return { options: { ...own(element, maker, { flat: '', 'aria-label': 'ariaLabel' }), ...(has(element, 'flat') ? { elevated: false } : {}), items: maker.placed(unslotted(element)), ...(fab.length ? { fab: maker.one(fab, 'fab') } : {}) } };
  } },
  'm-dialog': { factory: 'createDialog', floats: true, make(element, maker) {
    const { headline, fullscreen, ...rest } = off(own(element, maker, { open: '', 'aria-label': 'ariaLabel' }), ['noCloseOnScrimClick', 'closeOnOverlayClick'], ['noCloseOnEscape', 'closeOnEscape']), actions = slotted(element, 'actions'), content = unslotted(element);
    const text = content.every(child => typeof child === 'string') ? wordsOf({ ...element, children: content }) : undefined;
    return { options: { title: headline, ...rest, ...(fullscreen ? { size: 'fullscreen' } : {}), ...(text ? { content: text } : {}),
      buttons: actions.map(button => ({ text: wordsOf(button), variant: attr(button, 'variant') ?? 'filled' })) },
      ...(text === undefined && content.length ? { then: [['$.getContentElement().append(#);', maker.one(content, 'choices')]] } : {}), ...(has(element, 'open') ? { shown: ['open'] } : {}) };
  } },
  'm-snackbar': { factory: 'createSnackbar', floats: true, make: (element, maker) => ({ options: { ...(attr(element, 'message') === undefined ? { message: wordsOf(element) } : {}), ...own(element, maker, { open: '' }) }, ...(has(element, 'open') ? { shown: ['show'] } : {}) }) },
  'm-tooltip': { factory: 'createTooltip', floats: true, make(element, maker) {
    const { noShowOnHover, noShowOnFocus, ...options } = own(element, maker, { for: '' }), target = attr(element, 'for');
    return { options: { ...(target ? { target: maker.byId(target) } : {}), ...(attr(element, 'text') === undefined ? { text: wordsOf(element) } : {}), ...options, ...(noShowOnHover ? { showOnHover: false } : {}), ...(noShowOnFocus ? { showOnFocus: false } : {}) } };
  } },
};
