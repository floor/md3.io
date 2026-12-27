// The apps the scroll fields page shows in a device stage: a home's heating, a person's measurements, and a camera; and the time
// picker page's alert. What the fields do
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

/** A row that says a value, over the fields its button opens to set it; one row of a screen is open at a time. */
const setting = (name: string, icon: Icon, said: string, fields: string, { open = false, types = false } = {}) => {
  const part = name.toLowerCase(), button = (rest = {}) => m('button', { ...rest, variant: 'tonal', size: 'xs', 'aria-expanded': String(open), 'data-sets': part }, said);
  // The keyboard, beside the value while its fields are open: the list draws a row's own controls in its root, so what places them is on them.
  const ends = types ? `<span slot="trailing" style="display: flex; align-items: center; gap: 8px"><span data-types${open ? '' : ' hidden'}>${m('icon-button', { icon: symbols.keyboardFill, size: 'xs', 'aria-label': 'Type a value' })}</span>${button()}</span>` : button({ slot: 'trailing' });
  return `<div class="property-setting__part" data-part="${part}"${open ? ' data-shown' : ''}>${m('list', { 'aria-label': name, selection: 'none' }, m('list-item', { headline: name, 'leading-icon': symbols[icon] }, ends))}`
    + `<div class="property-setting__fields"${open ? '' : ' hidden'}>${fields}</div></div>`;
};
const fieldRow = (fields: readonly string[], rest = '') => `<div class="property-fields__row"${rest}>${fields.join('')}</div>`;
const upTo = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
/** The time picker page's alert, as M3 shows its scroll time picker inline
 *  (https://m3.material.io/components/time-pickers/overview): the picker is that page's own, the date's fields are the app's. */
export const alertWith = (picker: string) => app('alert', appScreen({ top: appBar('New alert', ['arrowBack', 'All alerts']), main: `<div class="property-setting"><div class="property-setting__group">`
  + setting('Date', 'calendarTodayFill', 'Fri, Nov 5, 2027', fieldRow(([['Month', SETTINGS_MONTHS, 'Nov'], ['Day', upTo(1, 30), 5], ['Year', upTo(2026, 2032), 2027]] as const)
    .map(([label, values, value]) => m('scroll-field', { values: values.join(','), value, sizing: 'fill', 'aria-label': label }))))
  + `${setting('Time', 'scheduleFill', '7:00 AM', picker, { open: true })}</div>`
  + `<div class="property-setting__part">${m('list', { 'aria-label': 'Repeat', selection: 'none' }, m('list-item', { headline: 'Recurring' }, m('switch', { slot: 'trailing', 'aria-label': 'Recurring' })))}</div></div>` }), 'setting');

/** A person's measurements, in either system: the units convert what the fields hold (the owner, 2026-12-27). */
const measurementsApp = ([pounds, kilograms, feet, inches, centimeters]: string[]) => {
  const either = (imperial: string[], metric: string[]) => fieldRow(imperial, ' data-unit="imperial"') + fieldRow(metric, ' data-unit="metric" hidden');
  return app('measurements', appScreen({
    top: m('app-bar', { slot: 'top', type: 'small', headline: 'Measurements', subtitle: 'Record weight and height', 'no-scroll': true },
      m('icon-button', { slot: 'leading', variant: 'tonal', icon: symbols.arrowBack, 'aria-label': 'Back' }) + m('button', { slot: 'trailing', variant: 'filled', 'data-save': true }, 'Save')),
    main: `<div class="property-setting"><div class="property-setting__group">`
      + setting('Units', 'squareFoot', 'Imperial', m('button-group', { selection: 'single', kind: 'connected', variant: 'tonal', 'equal-width': true, 'aria-label': 'Units', 'data-units': true },
        ['Imperial', 'Metric'].map((name, at) => m('button-group-item', { value: name.toLowerCase(), selected: at === 0 }, name)).join('')))
      + setting('Weight', 'scaleFill', '138 lbs', either([pounds!], [kilograms!]), { types: true })
      + `${setting('Height', 'straightenFill', `6' 1"`, either([feet!, inches!], [centimeters!]), { open: true, types: true })}</div></div>` }), 'setting property-app--measures');
};

/** A camera: its three values are set together, and the picture shows what they do. */
const cameraApp = (fields: string[]) => app('camera', appScreen({ main: `<div class="property-camera"><div class="property-camera__view"><img src="https://picsum.photos/id/1039/640/800" width="640" height="800" alt="A waterfall in a green valley" data-view>`
  + `<p class="property-camera__exposure" data-exposure aria-live="polite">Exposure 0</p></div>`
  + `<div class="property-fields__row">${fields.join('')}</div><div class="property-camera__actions">${typing}${m('button', { variant: 'filled', size: 'm', 'data-shoot': true }, 'Take photo')}`
  + `<span class="property-camera__last" data-last><img src="https://picsum.photos/id/1015/96/96" width="96" height="96" alt="The last photo"></span></div></div>` }));

export const FIELDS_APPS = { home: homeApp, measurements: measurementsApp, camera: cameraApp };
