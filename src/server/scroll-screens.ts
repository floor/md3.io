// The apps the scroll fields page shows in a device stage: a home's heating, a day's water and a camera. What the fields do
// there is in src/client/catalog/scroll-app.ts. Where they stand follows
// https://m3.material.io/components/scroll-fields/guidelines (read 2026-12-26): in the content they change, a value beside
// its unit, each labelled when they set different values, and a button near them to type a value instead.
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';

type Icon = keyof typeof symbols;
const app = (name: string, screen: string) => `<div class="property-app property-app--scaffold property-app--fields" data-playground-set data-fields-app="${name}">${screen}</div>`;
const typing = m('icon-button', { icon: symbols.keyboard, 'aria-label': 'Type a value', 'data-type-value': true });

/** A room: its name, its temperature now, and the one it is set to, in °C. */
const ROOMS: [string, Icon, number, number][] = [['Living room', 'home', 19, 21], ['Bedroom', 'bedtime', 18, 17], ['Kitchen', 'restaurant', 20, 19], ['Office', 'desktopWindows', 17, 20], ['Bathroom', 'waves', 21, 23]];
const heating = (now: number, set: number) => (now < set ? `${now}° now, heating to ${set}°` : `${now}° now, heating off`);
/** The room chosen in the list has its temperature in the fields. */
const homeApp = ([temperature, unit]: string[]) => app('home', appScreen({ top: appBar('Heating'), main: `<div class="property-fields"><p class="property-fields__title" data-room>${ROOMS[0]![0]}</p><p class="property-fields__text" data-status aria-live="polite">${heating(ROOMS[0]![2], ROOMS[0]![3])}</p>`
  + `<div class="property-fields__row" data-scroll-temperature>${temperature}${unit}${typing}</div></div>`
  + m('list', { 'aria-label': 'Rooms', selection: 'single', value: ROOMS[0]![0] }, ROOMS.map(([name, icon, now, set]) => m('list-item', { value: name, headline: name, 'supporting-text': now < set ? 'Heating' : 'Off', 'leading-icon': symbols[icon], 'trailing-text': `${set}°`, 'data-now': now, 'data-set': set })).join('')) }));

/** A drink: what it was, when, and how much, in ml. */
const DRINKS: [string, string, number][] = [['Water', '14:10', 200], ['Water', '13:20', 200], ['Tea', '11:45', 150], ['Water', '10:30', 150], ['Coffee', '9:40', 100], ['Water', '8:15', 200], ['Coffee', '7:30', 150], ['Juice', '7:10', 100]];
const GOAL = 2000, drunk = DRINKS.reduce((sum, [, , amount]) => sum + amount, 0);
const waterApp = ([amount, unit]: string[]) => app('water', appScreen({ top: appBar('Today'), main: `<div class="property-fields property-fields--end"><div class="property-fields__list">${m('list', { 'aria-label': 'Drinks today', selection: 'none' },
  DRINKS.map(([name, time, ml]) => m('list-item', { value: time, headline: name, 'supporting-text': time, 'trailing-text': `${ml} ml`, 'data-ml': ml })).join(''))}</div>`
  + `<div class="property-fields__total"><p class="property-fields__text" data-total aria-live="polite">${drunk} of ${GOAL} ml</p>${m('progress', { value: drunk, max: GOAL, 'aria-label': 'Water today' })}</div>`
  + `<div class="property-fields__row">${amount}${unit}${typing}</div>${m('button', { variant: 'filled', 'data-add': true }, 'Add water')}</div>` }));

/** A camera: its three values are set together, and the picture shows what they do. */
const cameraApp = (fields: string[]) => app('camera', appScreen({ main: `<div class="property-camera"><div class="property-camera__view"><img src="https://picsum.photos/id/1039/640/800" width="640" height="800" alt="A waterfall in a green valley" data-view>`
  + `<p class="property-camera__exposure" data-exposure aria-live="polite">Exposure 0</p></div>`
  + `<div class="property-fields__row">${fields.join('')}</div><div class="property-camera__actions">${typing}${m('button', { variant: 'filled', size: 'm', 'data-shoot': true }, 'Take photo')}`
  + `<span class="property-camera__last" data-last><img src="https://picsum.photos/id/1015/96/96" width="96" height="96" alt="The last photo"></span></div></div>` }));

export const FIELDS_APPS = { home: homeApp, water: waterApp, camera: cameraApp };
