// A walk to a table, from assets/playground/walk.json: its way on the town's map, its steps, and the app they make. A page
// takes what its component needs: a module alone, or the app. What a press does is data/scenes/follow-way.js.
import { symbols } from '../../shared/icons';
import { m } from '../../shared/markup';
import { PLACES } from '../../shared/town-places';
import { DRAWINGS } from '../drawings';
import { WALK, type Rows } from '../from-data';
import { townCredit, townMap, townPin, townSpot } from '../town-map';
import { navigationOf, windowApp, type AppNavigation, type AppSettings } from './window';

const { name, at } = PLACES.find(place => place.name === 'Osteria Ponte')!;
/** The way on the map (assets/playground/rome-walk.svg), where you are on it, and the place it leads to. */
export const walkMap = () => `<div class="property-town">${townMap}<div class="property-walk__way" data-way aria-hidden="true">${DRAWINGS['rome-walk']}</div>`
  + `<span class="property-town__marker" style="${townSpot(at)}" aria-hidden="true">${townPin(symbols.restaurant)}</span></div>${townCredit}`;

/** The steps, in their order; `chosen` is the one you are at. */
export const walkSteps = (rows: Rows, chosen?: string) => m('list', { 'aria-label': 'Steps', selection: 'single', value: chosen },
  rows(WALK, field => m('list-item', { value: field('id'), headline: field('title'), 'supporting-text': field('text'), 'trailing-text': field('note'), 'leading-avatar': field('id') })));

const NAVIGATION: AppNavigation = { destinations: [['go', 'Go', 'nearMe'], ['explore', 'Explore', 'explore'], ['saved', 'Saved', 'bookmark']], action: ['Share the walk', 'share'] };
/** The walk's app: the map, and its steps beside it, or under it where both do not fit (`reflow`). */
export const walkApp = ({ navigation = 'auto', width }: AppSettings) => windowApp('data-way-app',
  { layout: 'supporting-pane', reflow: true, ...(navigation === 'auto' ? { navigation } : {}), 'pane-bars': 'main-top supporting-top', 'main-label': 'Map', 'supporting-label': 'Steps' },
  (rows, inCode) => navigationOf(navigation, NAVIGATION, inCode ? undefined : width)
    + m('app-bar', { slot: 'main-top', headline: `To ${name}`, 'no-scroll': true }, m('icon-button', { slot: 'trailing', icon: symbols.search, 'aria-label': 'Search' }))
    + `<div slot="main" class="scaffold-pane scaffold-way">${walkMap()}</div>`
    + m('app-bar', { slot: 'supporting-top', headline: '9 min, 700 m', 'no-scroll': true, 'data-way-bar': true },
      m('icon-button', { slot: 'trailing', variant: 'filled', toggle: true, icon: symbols.playArrow, 'selected-icon': symbols.pauseFill, 'aria-label': 'Walk', 'data-way-play': true }))
    + `<div slot="supporting" class="scaffold-pane scaffold-people">${walkSteps(rows, inCode ? undefined : WALK.entries[0]!.id)}</div>`);
