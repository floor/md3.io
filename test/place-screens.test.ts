import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { hasPropertyOverview, playgroundHero, propertyOverview } from '../src/server/component-properties';
import { albumPage, placeContent, type Place } from '../src/server/place-screens';
import { albumOf } from '../src/shared/albums';
import { componentSlugs } from '../src/shared/components';
import { PHOTO_URLS, photosIn } from '../src/shared/photo-urls';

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

test('each album of the tabs page opens on its own songs, and albums that only show are not pressed', () => {
  const lists = overview('tabs').glance.content.lists as { albums: { albums: string[] }; songs: { tracks: [string, string][] }; artists: { people: string[][] } };
  const { data, page } = albumPage(Object.values(lists) as unknown as Place[]);
  const library = JSON.parse(data.slice(' data-library="'.length, -1).replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&')) as { title: string; songs: [string, string][] }[];
  expect(library.map(({ title }) => title)).toEqual(lists.albums.albums);
  expect(library.filter(({ songs }) => songs.length !== 4)).toEqual([]);
  // The songs and the artists of the other tabs are those albums'.
  expect(lists.songs.tracks.filter(([, on]) => !lists.albums.albums.includes(on))).toEqual([]);
  expect(lists.artists.people.map(([artist]) => artist!).sort()).toEqual([...new Set(lists.albums.albums.map(title => albumOf(title).artist))].sort());
  expect(page).toContain('data-album-page hidden');
  expect(albumPage([{ albums: ['Rubber Soul'] }])).toEqual({ data: '', page: '' });
  expect(placeContent('home', 'Home', { albums: ['Rubber Soul'] }, false)).not.toContain('clickable');
});

test('no two components show the same album', () => {
  const shown = new Map<string, Set<string>>();
  for (const slug of componentSlugs.filter(hasPropertyOverview)) {
    const html = (playgroundHero(slug) ?? '') + propertyOverview(slug, { playground: '', develop: '', codeIcon: '', playIcon: '' }, slug).html;
    expect(html.replace(PHOTO_URLS, '')).not.toContain('radiooooo');
    for (const { id, url } of photosIn(html)) if (url) shown.set(String(id), (shown.get(String(id)) ?? new Set()).add(slug));
  }
  expect(shown.size).toBeGreaterThan(80);
  // The icon button and the tooltip show the same player; the navigation bar and the scaffold, the same music app.
  expect([...new Set([...shown.values()].filter(({ size }) => size > 1).map(slugs => [...slugs].sort().join(' ')))].sort()).toEqual(['icon-button tooltip', 'navigation-bar scaffold']);
}, 30_000);
