// The drawing scripts/rome-map.ts writes: Rome's paths and street names, with the quarters and the sights named by hand.
// Each shape has a class, which the page's rules color with the theme, and a color of its own for the file by itself.
export interface RomeMap {
  width: number; height: number; water: string; parks: string; squares: string; major: string; middle: string; minor: string; walks: string;
  names: [name: string, x: number, y: number, turn: number][];
}
const fill = (kind: string, color: string, d: string, more = '') => `<path class="town__${kind}" fill="${color}"${more} d="${d}"/>`;
const line = (kind: string, color: string, width: number, d: string) => `<path class="town__${kind}" stroke="${color}" stroke-width="${width}" d="${d}"/>`;
const label = (kind: string, text: string, x: number, y: number, turn = 0) => `<text class="town__${kind}-name" transform="translate(${x} ${y})${turn ? ` rotate(${turn})` : ''}" dy="3.5">${text}</text>`;
/** Street names that a marker or a quarter's name lies over. */
const COVERED = ['Via Sora', 'Via della Scala'];
const SIGHTS: [string, number, number][] = [['Piazza Navona', 516, 84], ['Campo de’ Fiori', 466, 330], ['Villa Farnesina', 196, 474], ['Orto Botanico', 76, 600], ['Chiesa Nuova', 301, 112], ['Largo Argentina', 722, 336], ['Pantheon', 736, 84], ['Santa Maria in Trastevere', 340, 782]];
const QUARTERS: [string, number, number][] = [['PARIONE', 424, 182], ['REGOLA', 548, 470], ['TRASTEVERE', 236, 668], ['SANT’EUSTACHIO', 652, 170]];

export const romeMapSvg = (rome: RomeMap): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${rome.width} ${rome.height}" aria-hidden="true">
<metadata>© OpenStreetMap contributors, Open Database License, openstreetmap.org/copyright</metadata>
${[
  `<rect class="town__ground" fill="#f3edf7" width="${rome.width}" height="${rome.height}"/>`,
  fill('park', '#c4dfc4', rome.parks), fill('water', '#b4d4f3', rome.water, ' fill-rule="evenodd"'), fill('square', '#fff', rome.squares),
  '<g fill="none" stroke-linecap="round" stroke-linejoin="round">',
  line('walk', '#fff', 4, rome.walks), line('street', '#fff', 6, rome.minor), line('case', '#d5cfdb', 10.5, rome.middle), line('road', '#fff', 9, rome.middle),
  line('case town__case--wide', '#d5cfdb', 13.5, rome.major), line('avenue', '#feedbf', 12, rome.major),
  '</g>',
  '<g fill="#49454f" font-family="Roboto, system-ui, sans-serif" font-size="10" font-weight="500" text-anchor="middle">',
  ...rome.names.filter(([name]) => !COVERED.includes(name)).map(([name, x, y, turn]) => label('street', name, x, y, turn)), label('water', 'Tevere', 286, 466, 47),
  ...QUARTERS.map(([name, x, y]) => label('quarter', name, x, y)),
  ...SIGHTS.map(([name, x, y]) => `<circle class="town__sight" fill="#6750a4" cx="${x}" cy="${y - 11}" r="3.5"/>${label('sight', name, x, y)}`),
  '</g>',
].join('\n')}
</svg>
`;
