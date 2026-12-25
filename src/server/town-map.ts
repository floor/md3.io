// The center of Rome under the bottom sheet's restaurants (sheet-screens.ts): the Tiber, the streets, the squares and the
// gardens are OpenStreetMap's, drawn once by scripts/rome-map.ts into data/rome-map.json, in the theme's colors here
// (component-pages.css). Its license asks for the credit the map carries. What stands on it is placed in percent.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface RomeMap {
  width: number; height: number; water: string; parks: string; squares: string; major: string; middle: string; minor: string; walks: string;
  names: [name: string, x: number, y: number, turn: number][];
}
const rome = JSON.parse(readFileSync(resolve(import.meta.dir, '../../data/rome-map.json'), 'utf8')) as RomeMap;
export const TOWN = { width: rome.width, height: rome.height } as const;

const line = (kind: string, d: string) => `<path class="property-town__${kind}" d="${d}"/>`;
const label = (kind: string, text: string, x: number, y: number, turn = 0) => `<text class="property-town__${kind}-name" transform="translate(${x} ${y})${turn ? ` rotate(${turn})` : ''}" dy="3.5">${text}</text>`;
/** Street names that a marker or a quarter's name lies over. */
const COVERED = ['Via Sora', 'Via della Scala'];
const SIGHTS: [string, number, number][] = [['Piazza Navona', 516, 84], ['Campo de’ Fiori', 466, 330], ['Villa Farnesina', 196, 474], ['Orto Botanico', 76, 600], ['Chiesa Nuova', 301, 112], ['Largo Argentina', 722, 336], ['Pantheon', 736, 84], ['Santa Maria in Trastevere', 340, 782]];
const QUARTERS: [string, number, number][] = [['PARIONE', 424, 182], ['REGOLA', 548, 470], ['TRASTEVERE', 236, 668], ['SANT’EUSTACHIO', 652, 170]];

export const townMap = `<svg class="property-town__map" viewBox="0 0 ${TOWN.width} ${TOWN.height}" aria-hidden="true">`
  + line('park', rome.parks) + line('water', rome.water) + line('square', rome.squares)
  + line('walk', rome.walks) + line('street', rome.minor) + line('case', rome.middle) + line('road', rome.middle) + line('case property-town__case--wide', rome.major) + line('avenue', rome.major)
  + rome.names.filter(([name]) => !COVERED.includes(name)).map(([name, x, y, turn]) => label('street', name, x, y, turn)).join('') + label('water', 'Tevere', 286, 466, 47)
  + QUARTERS.map(([name, x, y]) => label('quarter', name, x, y)).join('')
  + SIGHTS.map(([name, x, y]) => `<circle class="property-town__sight" cx="${x}" cy="${y - 11}" r="3.5"/>${label('sight', name, x, y)}`).join('')
  + '</svg>';
/** Asked for by the data's license, on the map itself. */
export const townCredit = '<a class="property-town__credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>';
