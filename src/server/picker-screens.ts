// The apps around the time and the date pickers in a device stage, each on material's scaffold: an alarm edited in its page,
// the alarms, a stay to book and a contact. The picker is the page's own, written with its code; it stands in the page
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

const alarm = (value: string, time: string, headline: string, text: string, on: boolean) =>
  row('alarm', headline, text, { value, 'data-time': time, 'data-opens-picker': true }, toggle(`${text} alarm`, on));
const alarmsApp = (picker: string) => app(appScreen({ top: appBar('Alarms'),
  main: m('list', { 'aria-label': 'Alarms', selection: 'single', 'data-picker-alarms': true },
    alarm('weekdays', '07:00', '7:00 AM', 'Weekdays', true) + alarm('weekends', '09:30', '9:30 AM', 'Weekends', false) + alarm('swim', '18:15', '6:15 PM', 'Swimming, Thursday', true)) }),
{ over: `${m('fab', { icon: symbols.add, 'aria-label': 'New alarm', 'aria-haspopup': 'dialog', class: 'property-dialog-screen__fab', 'data-picker-add': true })}<template data-picker-new>${alarm('new', '08:00', '8:00 AM', 'Once', true)}</template>${picker}` });

const FEE = 40, NIGHTS = 6, STAY = STAYS.find(stay => stay.name === 'Painted cabin')!, NIGHT = STAY.price;
const stayApp = (picker: string) => app(appScreen({ top: appBar(STAY.name, ['arrowBack', 'All stays']),
  main: `<img class="property-stay__photo" src="https://picsum.photos/id/${STAY.photo}/854/420" alt="${STAY.name}, ${STAY.place}" width="854" height="420">`
    + m('list', { 'aria-label': 'Your stay', selection: 'single' }, row('calendarToday', 'Dates', `{short+7} – {short+13}, ${NIGHTS} nights`, { value: 'dates', 'data-opens-picker': true, 'data-picker-dates': true }))
    + m('divider')
    + m('list', { 'aria-label': 'Price', selection: 'none' }, m('list-item', { headline: `€${NIGHT} × ${NIGHTS} nights`, 'trailing-text': `€${NIGHT * NIGHTS}`, 'data-picker-nights': true })
      + m('list-item', { headline: 'Cleaning', 'trailing-text': `€${FEE}` }) + m('list-item', { headline: 'Total', 'trailing-text': `€${NIGHT * NIGHTS + FEE}`, 'data-picker-total': true }))
    + m('divider')
    + m('list', { 'aria-label': 'Good to know', selection: 'none' }, row('schedule', 'Arrive from 3:00 PM', 'Leave by 11:00 AM') + row('person', 'Mia Torres is your host', 'Answers within an hour')) }), { night: String(NIGHT), fee: String(FEE), over: picker });

const contactApp = (picker: string) => app(appScreen({ top: appBar('Edit contact', ['arrowBack', 'All contacts']),
  main: `<div class="property-app__fields">${m('text-field', { variant: 'outlined', label: 'Name', value: 'Ada Vale' })}${m('text-field', { variant: 'outlined', label: 'Email', value: 'ada@example.com' })}${m('text-field', { variant: 'outlined', label: 'City', value: 'Geneva' })}</div>`
    + m('list', { 'aria-label': 'Details', selection: 'single' }, row('calendarToday', 'Birthday', 'May 14, 1994', { value: 'birthday', 'data-opens-picker': true, 'data-picker-birthday': true })) }), { over: picker });

export const PICKER_APPS = { alarm: alarmApp, alarms: alarmsApp, stay: stayApp, contact: contactApp };
