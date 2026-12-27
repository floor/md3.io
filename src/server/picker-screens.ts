// The apps around the time and the date pickers in a device stage, each on material's scaffold: an alarm edited in its page,
// a stay to book, and an event to add. The picker is the page's own, written with its code; it stands in the page
// (inline) or over the app, its scrim with it. What a press does is in src/client/catalog/picker-app.ts.
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { STAYS } from '../shared/stays';
import { appBar, appScreen } from './app-screen';

type Icon = keyof typeof symbols;
const row = (icon: Icon, headline: string, text: string, rest: Record<string, unknown> = {}, inside = '') =>
  m('list-item', { headline, 'supporting-text': text, 'leading-icon': symbols[icon], ...rest }, inside);
const toggle = (label: string, checked: boolean) => m('switch', { slot: 'trailing', checked, 'aria-label': label });
const app = (screen: string, { over = '', ...data }: Record<string, string> = {}) =>
  `<div class="property-app property-app--scaffold property-dialog-screen property-dialog-screen--scrim" data-playground-set data-picker-app${Object.entries(data).map(([name, value]) => ` data-${name}="${value}"`).join('')}>${screen}${over}</div>`;

const DAYS = [['Mon', 'Monday'], ['Tue', 'Tuesday'], ['Wed', 'Wednesday'], ['Thu', 'Thursday'], ['Fri', 'Friday'], ['Sat', 'Saturday'], ['Sun', 'Sunday']] as const;
const alarmApp = (picker: string) => app(appScreen({ top: appBar('Alarm', ['arrowBack', 'All alarms']),
  main: `<div class="property-alarm"><div class="property-alarm__time">${picker}</div><p class="property-alarm__rings" role="status" data-picker-rings>Rings on weekdays at 7:00 AM</p>`
    + `${m('button-group', { selection: 'multi', kind: 'connected', variant: 'tonal', 'equal-width': true, 'aria-label': 'Days', 'data-picker-days': true },
      DAYS.map(([value, name], at) => m('button-group-item', { value, 'aria-label': name, selected: at < 5 }, value.charAt(0))).join(''))}</div>`
    + m('list', { 'aria-label': 'Alarm settings', selection: 'none' }, row('musicNote', 'Fade in', 'Over 30 seconds', {}, toggle('Fade in', true)) + row('snooze', 'Snooze', '10 minutes', {}, toggle('Snooze', true))
      + row('lightMode', 'Bedside lamp', 'On when the alarm rings', {}, toggle('Bedside lamp', false))) }));

const FEE = 40, NIGHTS = 6, STAY = STAYS.find(stay => stay.name === 'Painted cabin')!, NIGHT = STAY.price;
const stayApp = (picker: string) => app(appScreen({ top: appBar(STAY.name, ['arrowBack', 'All stays']),
  main: `<img class="property-stay__photo" src="https://picsum.photos/id/${STAY.photo}/854/420" alt="${STAY.name}, ${STAY.place}" width="854" height="420">`
    + m('list', { 'aria-label': 'Your stay', selection: 'single' }, row('calendarToday', 'Dates', `{short+7} – {short+13}, ${NIGHTS} nights`, { value: 'dates', 'data-opens-picker': true, 'data-picker-dates': true }))
    + m('divider')
    + m('list', { 'aria-label': 'Price', selection: 'none' }, m('list-item', { headline: `€${NIGHT} × ${NIGHTS} nights`, 'trailing-text': `€${NIGHT * NIGHTS}`, 'data-picker-nights': true })
      + m('list-item', { headline: 'Cleaning', 'trailing-text': `€${FEE}` }) + m('list-item', { headline: 'Total', 'trailing-text': `€${NIGHT * NIGHTS + FEE}`, 'data-picker-total': true }))
    + m('divider')
    + m('list', { 'aria-label': 'Good to know', selection: 'none' }, row('schedule', 'Arrive from 3:00 PM', 'Leave by 11:00 AM') + row('person', 'Mia Torres is your host', 'Answers within an hour')) }), { night: String(NIGHT), fee: String(FEE), over: picker });

/** What a week holds, from Sunday. */
const WEEK: readonly (readonly [Icon, string, string])[][] = [
  [['restaurant', 'Brunch at home', '11:00 AM']],
  [['groups', 'Team meeting', '9:30 AM'], ['musicNote', 'Piano lesson', '6:00 PM']],
  [['person', 'Dentist', '2:15 PM']],
  [],
  [['restaurant', 'Lunch with Mia', '12:30 PM'], ['shoppingCart', 'Groceries', '5:30 PM']],
  [['videocam', 'Call with Leo', '10:00 AM'], ['pets', 'Vet, with Biscuit', '4:45 PM']],
  [['shoppingCart', 'Farmers market', '9:00 AM'], ['musicNote', 'Choir', '3:00 PM']],
];
/** An event added to a calendar (the owner, 2026-12-27). Its date picker is a dialog on a compact screen and docked under
 *  its field on a larger one, as M3 has it (https://m3.material.io/components/date-pickers/guidelines); `day` is its date. */
export const eventApp = (picker: string, day: Date) => `<div class="property-app property-app--scaffold property-app--event" data-event-app>${appScreen({
  top: appBar('New event', ['close', 'Close'], [m('button', { slot: 'trailing', variant: 'filled', size: 'xs', 'data-save': true }, 'Save')]),
  main: `<div class="property-event"><div class="property-event__form">${m('text-field', { variant: 'outlined', label: 'Title', value: 'Dinner with Ada', 'data-event-title': true })}${picker}${m('text-field', { variant: 'outlined', label: 'Place', value: 'Chez Luc', 'data-event-place': true })}</div>`
    + `<div class="property-event__plan" data-event-plan><p class="property-event__day" role="status" data-event-day>${day.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>`
    + WEEK.map((events, at) => `<div data-weekday="${at}"${at === day.getDay() ? '' : ' hidden'}>${events.length ? m('list', { 'aria-label': 'Already planned', selection: 'none', variant: 'segmented' }, events.map(([icon, name, time]) => row(icon, name, time)).join('')) : '<p class="property-event__free">Nothing else that day</p>'}</div>`).join('')
    + `${m('list', { 'aria-label': 'New', selection: 'none', variant: 'segmented', class: 'property-event__new', 'data-event-dated': true }, row('calendarToday', 'Dinner with Ada', '7:30 PM, Chez Luc', { 'data-event-new': true }))}</div></div>` })}</div>`;

export const PICKER_APPS = { alarm: alarmApp, stay: stayApp };
