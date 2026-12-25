// An app's screen, as every example in a device builds it: material's scaffold, drawn on the server, with the app's bars
// in its slots and its content in the pane, which scrolls. What floats over a screen (a snackbar, a floating toolbar) or
// covers it stands beside the scaffold, in the app.
import { renderScaffold } from 'material/components/scaffold/server';
import { scaffoldStyles } from './element-styles';

/** The markup's first element, in a slot of the scaffold's. */
export const inSlot = (slot: string, markup: string): string => markup.replace(/^<([\w-]+)/, `<$1 slot="${slot}"`);

export const appScreen = ({ top = '', main, bottom = '' }: { top?: string; main: string; bottom?: string }): string =>
  renderScaffold({ layout: 'single-pane' }, `${top}<div slot="main">${main}</div>${bottom && inSlot('bottom', bottom)}`, scaffoldStyles);
