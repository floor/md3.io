// The apps the scroll fields page shows in a device stage: a home's heating, an alert's date and time (the time picker page's
// too), and a camera. What the fields do
// there is in src/client/catalog/scroll-app.ts. Where they stand follows
// https://m3.material.io/components/scroll-fields/guidelines (read 2026-12-26): in the content they change, a value beside
// its unit, each labelled when they set different values, and a button near them to type a value instead.
import { SETTINGS_MONTHS } from '../shared/content/scroll-fields';
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';

type Icon = keyof typeof symbols;
const app = (name: string, screen: string, kind = 'fields') => `<div class="property-app property-app--scaffold property-app--${kind}" data-playground-set data-fields-app="${name}">${screen}</div>`;
const typing = m('icon-button', { icon: symbols.keyboard, 'aria-label': 'Type a value', 'data-type-value': true });

/** A room: its name, its temperature now, and the one it is set to, in °C. */
const ROOMS: [string, Icon, number, number][] = [['Living room', 'home', 19, 21], ['Bedroom', 'bedtime', 18, 17], ['Kitchen', 'restaurant', 20, 19], ['Office', 'desktopWindows', 17, 20], ['Bathroom', 'waves', 21, 23]];
const heating = (now: number, set: number) => (now < set ? `${now}° now, heating to ${set}°` : `${now}° now, heating off`);
/** The room chosen in the list has its temperature in the fields. */
const homeApp = ([temperature, unit]: string[]) => app('home', appScreen({ top: appBar('Heating'), main: `<div class="property-fields"><p class="property-fields__title" data-room>${ROOMS[0]![0]}</p><p class="property-fields__text" data-status aria-live="polite">${heating(ROOMS[0]![2], ROOMS[0]![3])}</p>`
  + `<div class="property-fields__row" data-scroll-temperature>${temperature}${unit}${typing}</div></div>`
  + m('list', { 'aria-label': 'Rooms', selection: 'single', value: ROOMS[0]![0] }, ROOMS.map(([name, icon, now, set]) => m('list-item', { value: name, headline: name, 'supporting-text': now < set ? 'Heating' : 'Off', 'leading-icon': symbols[icon], 'trailing-text': `${set}°`, 'data-now': now, 'data-set': set })).join('')) }));

/** An alert's date and time, set in its page as M3 shows its scroll time picker inline
 *  (https://m3.material.io/components/time-pickers/overview): a row's button opens the fields that set it, one row at a time. */
const setting = (name: string, icon: Icon, said: string, fields: string, open = false) => `<div class="property-alert__part" data-part="${name.toLowerCase()}"${open ? ' data-shown' : ''}>`
  + m('list', { 'aria-label': name, selection: 'none' }, m('list-item', { headline: name, 'leading-icon': symbols[icon] },
    m('button', { slot: 'trailing', variant: 'tonal', size: 'xs', 'aria-expanded': String(open), 'data-sets': name.toLowerCase() }, said)))
  + `<div class="property-alert__fields"${open ? '' : ' hidden'}>${fields}</div></div>`;
const INLINE_TIME = m('timepicker', { inline: true, type: 'scroll', value: '07:00', 'aria-label': 'Time' });
const alertApp = (fields: string[], picker = INLINE_TIME) => app('alert', appScreen({ top: appBar('New alert', ['arrowBack', 'All alerts']), main: `<div class="property-alert"><div class="property-alert__group">`
  + setting('Date', 'calendarTodayFill', 'Fri, Nov 5, 2027', `<div class="property-fields__row">${fields.join('')}</div>`)
  + `${setting('Time', 'scheduleFill', '7:00 AM', picker, true)}</div>`
  + `<div class="property-alert__part">${m('list', { 'aria-label': 'Repeat', selection: 'none' }, m('list-item', { headline: 'Recurring' }, m('switch', { slot: 'trailing', 'aria-label': 'Recurring' })))}</div></div>` }), 'alert');

const upTo = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
/** The alert of the time picker page: the picker is that page's own, the date's fields are the app's. */
export const alertWith = (picker: string) => alertApp(([['Month', SETTINGS_MONTHS, 'Nov'], ['Day', upTo(1, 30), 5], ['Year', upTo(2026, 2032), 2027]] as const)
  .map(([label, values, value]) => m('scroll-field', { values: values.join(','), value, sizing: 'fill', 'aria-label': label })), picker);

/** A camera: its three values are set together, and the picture shows what they do. */
const cameraApp = (fields: string[]) => app('camera', appScreen({ main: `<div class="property-camera"><div class="property-camera__view"><img src="https://picsum.photos/id/1039/640/800" width="640" height="800" alt="A waterfall in a green valley" data-view>`
  + `<p class="property-camera__exposure" data-exposure aria-live="polite">Exposure 0</p></div>`
  + `<div class="property-fields__row">${fields.join('')}</div><div class="property-camera__actions">${typing}${m('button', { variant: 'filled', size: 'm', 'data-shoot': true }, 'Take photo')}`
  + `<span class="property-camera__last" data-last><img src="https://picsum.photos/id/1015/96/96" width="96" height="96" alt="The last photo"></span></div></div>` }));

export const FIELDS_APPS = { home: homeApp, alert: alertApp, camera: cameraApp };
