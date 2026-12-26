// The clock behind the dialog page's examples in a device: an alarm's settings, where the dialog picks its sound, and the
// alarms, where the FAB opens a full-screen dialog. What opens a dialog has `data-opens-dialog`; the dialog stands over the
// scaffold, its own overlay the scrim. What a press does is in src/client/catalog/dialog.ts. The settings follow M3's layout,
// read on 2026-11-28: a small app bar with a back button and its headline (https://m3.material.io/components/app-bars/specs),
// two-line items with a leading icon and no dividers (https://m3.material.io/components/lists/specs), and a switch for a
// setting that applies at once (https://m3.material.io/components/switch/guidelines).
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';

const app = (screen: string, over: string, full = false) => `<div class="property-app property-app--scaffold property-dialog-screen${full ? '' : ' property-dialog-screen--scrim'}">${screen}${over}</div>`;
const row = (icon: keyof typeof symbols, headline: string, text: string, rest: Record<string, unknown> = {}, control = '') =>
  m('list-item', { headline, 'supporting-text': text, 'leading-icon': symbols[icon], ...rest }, control);
const toggle = (label: string, checked: boolean) => m('switch', { slot: 'trailing', checked, 'aria-label': label });

export const alarmApp = (dialog: string) => app(appScreen({ top: appBar('Alarm', ['arrowBack', 'Back']),
  main: m('list', { 'aria-label': 'Alarm settings', selection: 'single' }, row('schedule', 'Time', '7:00 AM') + row('calendarToday', 'Repeat', 'Weekdays')
    + row('musicNote', 'Alarm sound', 'None', { value: 'sound', 'data-opens-dialog': true }) + row('snooze', 'Snooze', '10 minutes', {}, toggle('Snooze', true))) }), dialog);

export const alarmsApp = (dialog: string) => app(appScreen({ top: appBar('Alarms'),
  main: m('list', { 'aria-label': 'Alarms', selection: 'none' }, row('alarm', '7:00 AM', 'Weekdays', {}, toggle('7:00 AM', true)) + row('alarm', '9:30 AM', 'Weekends', {}, toggle('9:30 AM', false))) }),
  m('fab', { icon: symbols.add, 'aria-label': 'New alarm', 'aria-haspopup': 'dialog', class: 'property-dialog-screen__fab', 'data-opens-dialog': true }) + dialog, true);
