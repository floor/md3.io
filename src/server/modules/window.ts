// An app in a window of any size: modules (mail.ts, chat.ts) in the panes of material's scaffold, with the navigation its page
// asks for. It is written once and made twice: drawn on the server for its figure, and as the tree its code is written from.
import { renderScaffold } from 'material/components/scaffold/server';
import { symbols } from '../../shared/icons';
import { m } from '../../shared/markup';
import type { Made } from '../component-properties';
import { scaffoldStyles } from '../element-styles';
import { drawn, written, type Rows } from '../from-data';
import { sceneCodes } from '../scene-code';

type Icon = keyof typeof symbols;
/** The navigation an app shows: material's choice by width (`auto`), or one kind at every width. */
export type Navigation = 'auto' | 'bar' | 'rail' | 'expanded' | 'none';
export interface AppNavigation {
  destinations: readonly (readonly [value: string, label: string, icon: Icon])[];
  /** What the rail's button does: its name and its icon. */
  action: readonly [label: string, icon: Icon];
}

/** From this width the scaffold expands its rail (its large window size class). */
const EXPANDS_AT = 1200;
/**
 * The bar and the rail, each with every destination; the first is the one shown. `width`: what the app opens at, where it
 * is known. Its rail is then drawn as the scaffold will have it, not collapsed and expanded once its script is there.
 */
export const navigationOf = (kind: Navigation, { destinations, action: [label, icon] }: AppNavigation, width = 0): string => {
  const value = destinations[0]![0], items = (tag: string) => destinations.map(([id, text, symbol]) => m(`${tag}-item`, { value: id, icon: symbols[symbol] }, text)).join('');
  const bar = m('navigation-bar', { slot: 'bottom', value, 'aria-label': 'Main' }, items('navigation-bar'));
  const rail = m('navigation-rail', { slot: 'leading', value, 'aria-label': 'Main', ...(kind === 'expanded' || (kind === 'auto' && width >= EXPANDS_AT) ? { expanded: true } : {}), ...(kind === 'rail' ? {} : { 'expanded-width': 220 }), 'no-toggle': true },
    (kind === 'expanded' ? m('extended-fab', { slot: 'header', icon: symbols[icon], variant: 'tertiary' }, label) : m('fab', { slot: 'header', icon: symbols[icon], 'aria-label': label, variant: 'tertiary' })) + items('navigation-rail'));
  return kind === 'none' ? '' : kind === 'auto' ? bar + rail : kind === 'bar' ? bar : rail;
};

/** What a page may set of an app. */
export interface AppSettings {
  navigation?: Navigation;
  /** The first item is open beside its list from the start, in a stage that opens wide enough for both. */
  open?: boolean;
  /** The width it opens at, from its stage's device; the code has none, where the scaffold measures its own. */
  width?: number;
}
/**
 * An app: the scaffold's attributes, its hook for its script (data/scenes), and what it holds. `inCode` tells the code's
 * tree from the figure's: there a script fills what comes from the data.
 */
export const windowApp = (hook: string, attributes: Record<string, string | true>, children: (rows: Rows, inCode: boolean) => string): Made => {
  const around = (scaffold: string) => `<div class="property-app-window" ${hook}>${scaffold}</div>`;
  const tree = around(m('scaffold', attributes, children(written, true)));
  const { html, ...frameworks } = sceneCodes({ markup: tree, html: tree, vanilla: '', draw: () => '' });
  return {
    config: Object.fromEntries(Object.entries(attributes).map(([name, value]) => [name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()), value])),
    markup: around(renderScaffold(Object.fromEntries(Object.entries(attributes).map(([name, value]) => [name, value === true ? '' : value])), children(drawn, false), scaffoldStyles)), html, frameworks,
  };
};
