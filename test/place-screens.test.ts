import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { placeContent, type Place } from '../src/server/place-screens';

const overview = (slug: string) => JSON.parse(readFileSync(resolve(import.meta.dir, `../data/overview/${slug}.json`), 'utf8'));

test('a destination is a list, album cards or photos by day, and only the current one shows', () => {
  const list = placeContent('songs', 'Songs', [['Honeydew', 'Waterhouse', '3:25', 1015], ['Flight', 'Seat 12A', '', 'flight']], false);
  expect(list).toStartWith('<m-list');
  expect(list).toContain('leading-image="https://picsum.photos/id/1015/112/112"');
  expect(list).toContain('leading-icon="');
  expect(list).not.toContain(' hidden');

  // Mail that goes out is listed by who it goes to.
  const people = placeContent('outbox', 'Outbox', { people: [['To Ali Connors', 'Re: Brunch', 'Sending'], ['To the team', 'Notes', 'Sending']] }, true);
  expect([...people.matchAll(/leading-avatar="(\w)"/g)].map(([, letter]) => letter)).toEqual(['A', 'T']);
  expect(people).toMatch(/^<m-list[^>]* hidden/);

  const cards = placeContent('albums', 'Albums', { cards: [['Glasshouse', 'The Lindens', '', 530]] }, true);
  expect(cards).toMatch(/^<div class="property-covers" data-for="albums" hidden><m-card/);
  const days = placeContent('photos', 'Photos', { photos: [['Today', [[1011, 'A canoe']]]] }, false);
  expect(days).toContain('alt="A canoe"');
});

test('the navigation pages show no bare rows of text where an app has photos, faces or icons', () => {
  for (const slug of ['navigation-bar', 'navigation-rail', 'navigation-drawer', 'tabs']) for (const part of ['hero', 'glance']) {
    for (const [name, place] of Object.entries(overview(slug)[part].content.lists as Record<string, Place>)) {
      if (!Array.isArray(place) || name === 'shopping') continue;
      expect(place.filter(row => row[3] === undefined).map(row => `${slug} ${part} ${name}: ${row[0]}`)).toEqual([]);
    }
  }
});
