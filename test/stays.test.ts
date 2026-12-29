import { describe, expect, test } from 'bun:test';
import { STAY_FILTERS, STAYS, STAYS_CHOSEN, stayShown } from '../src/shared/stays';

const names = (...chosen: string[]) => STAYS.filter(stay => stayShown(stay, chosen)).map(stay => stay.name);

describe("the side sheet's stays", () => {
  test('nothing ticked leaves every place', () => expect(names()).toHaveLength(STAYS.length));
  test('types widen the choice, extras narrow it', () => {
    expect(names('Tent')).toEqual(['Glacier camp']);
    expect(names('Tent', 'Historic')).toEqual(['Castle rooms', 'Glacier camp', 'Old town rooms']);
    expect(names('House', 'Breakfast', 'Water view')).toEqual(['Caldera house']);
  });
  test('every filter finds a place, and the first choice is made of filters', () => {
    const options: string[] = STAY_FILTERS.flatMap(filter => [...filter.options]);
    for (const option of options) expect(names(option).length).toBeGreaterThan(0);
    for (const option of STAYS_CHOSEN) expect(options).toContain(option);
  });
});
