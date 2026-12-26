// An app's screen, as every example in a device builds it: material's scaffold, drawn on the server, with the app's bars
// in its slots and its content in the pane, which scrolls. What floats over a screen (a snackbar, a floating toolbar) or
// covers it stands beside the scaffold, in the app.
import { renderScaffold } from 'material/components/scaffold/server';
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { scaffoldStyles } from './element-styles';

type Icon = keyof typeof symbols;
/** A bar's icon button: its icon, its name, and what else it carries. */
type BarButton = readonly [Icon, string, Record<string, unknown>?];
const barButton = (slot: string, [icon, label, rest = {}]: BarButton) => m('icon-button', { slot, icon: symbols[icon], 'aria-label': label, ...rest });
/** An app's small bar, for the scaffold's top slot; an action already written stands as it is. */
export const appBar = (headline: string, leading?: BarButton, actions: readonly (BarButton | string)[] = []): string =>
  m('app-bar', { slot: 'top', type: 'small', headline, 'no-scroll': true }, (leading ? barButton('leading', leading) : '') + actions.map(action => typeof action === 'string' ? action : barButton('trailing', action)).join(''));

/** The markup's first element, in a slot of the scaffold's. */
export const inSlot = (slot: string, markup: string): string => markup.replace(/^<([\w-]+)/, `<$1 slot="${slot}"`);

export const appScreen = ({ top = '', main, bottom = '', leading = '' }: { top?: string; main: string; bottom?: string; leading?: string }): string =>
  renderScaffold({ layout: 'single-pane' }, `${top}${leading && inSlot('leading', leading)}<div slot="main">${main}</div>${bottom && inSlot('bottom', bottom)}`, scaffoldStyles);
