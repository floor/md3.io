// The stays app under the side sheet's filters (src/server/sheet-screens.ts draws it, src/client/catalog/side-sheet.ts
// filters it): the places, what they can be filtered by, and which ones a choice leaves.
export const STAY_FILTERS = [
  { title: 'Type of place', by: 'kind', options: ['House', 'Cabin', 'Tent', 'Historic'] },
  { title: 'Extras', by: 'extras', options: ['Breakfast', 'Water view', 'Pets welcome'] },
] as const;
export type StayKind = (typeof STAY_FILTERS)[0]['options'][number];
export type StayExtra = (typeof STAY_FILTERS)[1]['options'][number];
export interface Stay { name: string; place: string; price: number; photo: number; kind: StayKind; extras: readonly StayExtra[] }

export const STAYS: readonly Stay[] = [
  { name: 'Caldera house', place: 'Santorini', price: 210, photo: 49, kind: 'House', extras: ['Breakfast', 'Water view'] },
  { name: 'Painted cabin', place: 'Vermont', price: 95, photo: 76, kind: 'Cabin', extras: ['Pets welcome'] },
  { name: 'Yellow house', place: 'Reykjavik', price: 165, photo: 514, kind: 'House', extras: ['Breakfast'] },
  { name: 'Pier boathouse', place: 'Lake Starnberg', price: 140, photo: 594, kind: 'Cabin', extras: ['Water view', 'Pets welcome'] },
  { name: 'Castle rooms', place: 'Bavaria', price: 260, photo: 1040, kind: 'Historic', extras: ['Breakfast'] },
  { name: 'Terrace studio', place: 'Oia', price: 175, photo: 947, kind: 'House', extras: ['Water view'] },
  { name: 'Glacier camp', place: 'Khumbu', price: 60, photo: 1036, kind: 'Tent', extras: ['Breakfast', 'Pets welcome'] },
  { name: 'Courtyard rooms', place: 'Hoi An', price: 85, photo: 428, kind: 'House', extras: ['Breakfast', 'Pets welcome'] },
  { name: 'Old town rooms', place: 'Valencia', price: 110, photo: 78, kind: 'Historic', extras: ['Pets welcome'] },
];
/** What the sheet has ticked as the page opens. */
export const STAYS_CHOSEN: readonly string[] = ['House', 'Cabin'];

/** Any of the types ticked, and every extra ticked; a group with nothing ticked leaves every place. */
export function stayShown(stay: Pick<Stay, 'kind' | 'extras'>, chosen: readonly string[]): boolean {
  const kinds = STAY_FILTERS[0].options.filter(kind => chosen.includes(kind));
  const extras = STAY_FILTERS[1].options.filter(extra => chosen.includes(extra));
  return (!kinds.length || kinds.includes(stay.kind)) && extras.every(extra => stay.extras.includes(extra));
}
export const staysCount = (shown: number): string => `${shown} of ${STAYS.length} places`;
