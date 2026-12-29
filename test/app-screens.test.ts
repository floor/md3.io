import { describe, expect, test } from 'bun:test';
import { figuresOf } from '../src/server/component-properties';

// The owner, 2026-12-25: an app shown in a device is built as a reader would build it, on material's scaffold.
describe('the apps in the device stages', () => {
  for (const [slug, places] of [['carousel', ['hero', 'glance']], ['segmented-button', ['hero', 'glance']], ['list', ['hero']], ['snackbar', ['hero', 'glance', 'placement/bar', 'placement/start', 'behavior/short', 'behavior/queue']], ['badge', ['hero', 'glance', 'placement/bar', 'placement/rail']], ['menu', ['hero', 'glance', 'placement/above', 'placement/below']], ['tooltip', ['hero', 'glance', 'placement/below', 'placement/above']], ['scroll-fields', ['hero', 'glance', 'placement/inline']], ['loading-indicator', ['hero', 'glance', 'placement/page', 'placement/end']], ['progress', ['hero', 'glance', 'placement/edge', 'placement/item']], ['fab', ['hero', 'glance']], ['extended-fab', ['hero', 'glance']], ['fab-menu', ['hero', 'glance']], ['timepicker', ['hero', 'glance']], ['datepicker', ['hero', 'glance']], ['dialog', ['hero', 'glance', 'variant/basic', 'variant/full-screen']], ['app-bar', ['hero', 'glance', 'scroll/flat', 'scroll/scrolled']], ['bottom-sheet', ['hero', 'glance', 'variant/standard', 'variant/modal']], ['side-sheet', ['variant/standard', 'variant/modal']], ['snackbar', ['hero', 'glance']], ['toolbar', ['hero', 'glance', 'variant/docked', 'variant/floating']], ['search', ['hero', 'glance', 'style/contained', 'style/divided', 'layout/fullscreen-contained', 'layout/docked-contained', 'layout/fullscreen-divided', 'layout/docked-divided']]] as const) {
    test(`${slug}: each screen is the scaffold's`, () => {
      const figures = figuresOf(slug);
      for (const place of places) expect(figures.find(({ at }) => at === place)?.markup, `${slug} ${place}`).toContain('<m-scaffold');
    });
  }
  test('a docked toolbar is in the bottom slot, a floating one over the screen', () => {
    const markup = (place: string) => figuresOf('toolbar').find(({ at }) => at === place)!.markup;
    expect(markup('variant/docked')).toMatch(/<m-toolbar[^>]* slot="bottom"/);
    expect(markup('variant/floating')).not.toMatch(/<m-toolbar[^>]* slot=/);
  });
});
