// The center of Rome under the bottom sheet's restaurants (sheet-screens.ts) and the travel app's places (travel-screens.ts):
// the Tiber, the streets, the squares and the gardens are OpenStreetMap's, drawn once by scripts/rome-map.ts into
// assets/playground/rome-map.svg, which the examples' code imports. Here it takes the theme's colors (component-pages.css).
// Its license asks for the credit the map carries. What stands on it is placed in percent.
import { DRAWINGS } from './drawings';

const [, width, height] = /viewBox="0 0 (\d+) (\d+)"/.exec(DRAWINGS['rome-map'])!;
export const TOWN = { width: Number(width), height: Number(height) } as const;

export const townMap = `<div class="property-town__map">${DRAWINGS['rome-map'].replace(/class="([^"]*)"/g, (_, names: string) => `class="${names.split(' ').map(name => `property-${name}`).join(' ')}"`)}</div>`;
/** Where a place stands, in percent of the town. */
export const townSpot = ([x, y]: readonly [number, number]) => `left:${+(x / TOWN.width * 100).toFixed(2)}%;top:${+(y / TOWN.height * 100).toFixed(2)}%`;
/** What marks a place: the pin's shape, and what kind of place it is. */
export const townPin = (icon: string) => `<span class="property-town__pin" aria-hidden="true">${DRAWINGS['map-pin']}${icon}</span>`;
/** Asked for by the data's license, on the map itself. */
export const townCredit = '<a class="property-town__credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>';
