import { describe, expect, test } from 'bun:test';
import { mapApp } from '../src/server/sheet-screens';
import { TOWN } from '../src/server/town-map';
import { PLACES } from '../src/shared/town-places';

describe("the bottom sheet's map", () => {
  const page = mapApp(false, content => `<m-bottom-sheet>${content}</m-bottom-sheet>`);
  test('carries the credit its data is licensed for', () => {
    expect(page).toContain('© OpenStreetMap contributors');
    expect(page).toContain('href="https://www.openstreetmap.org/copyright"');
  });
  test('has a marker for each restaurant, on the map, the first one chosen', () => {
    expect(page.match(/class="property-town__marker"/g)).toHaveLength(PLACES.length);
    expect(page.match(/aria-pressed="true"/g)).toHaveLength(1);
    for (const { name, at: [x, y] } of PLACES) {
      expect(x, name).toBeWithin(0, TOWN.width);
      expect(y, name).toBeWithin(0, TOWN.height);
    }
  });
});
