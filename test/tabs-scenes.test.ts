import { expect, test } from 'bun:test';
import { sceneBrowser, openScene, captureScene } from './scenario-scene-harness';
import { componentCode, initialComponentState, normalizeComponentState, components } from '../src/shared/components';
import { showCode } from '../scripts/panel-driver';

test('named tabs show matching live panels and keep selection, controls and code in sync', async () => {
  await sceneBrowser(async page => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const rows = [
      ['trip-planner', 'Your Lisbon weekend', 'Morning flight', 'Trips', 'trips', 'Lisbon weekend'],
      ['media-gallery', 'Your saved library', 'A walk along the coast', 'Photos', 'photos', 'Day at the lake'],
      ['recipe-sections', 'Lemon pasta', 'A bright weeknight dinner', 'Ingredients', 'ingredients', '200 g spaghetti'],
    ];
    for (const width of [1024, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [id, title, initial, tabName, active, next] of rows) {
        const frame = await openScene(page, 'tabs', id);
        expect(await frame.getByText(title, { exact: true }).count()).toBe(1);
        expect(await frame.getByRole('tabpanel').getByText(initial, { exact: true }).count()).toBe(1);
        const card = await frame.locator('m-card').boundingBox();
        const viewport = await frame.locator('body').boundingBox();
        expect(card && viewport && card.x >= viewport.x && card.x + card.width <= viewport.x + viewport.width + 1).toBe(true);
        await captureScene(page, 'tabs', id, width);
        await frame.getByRole('tab', { name: tabName, exact: true }).click();
        await frame.getByRole('tabpanel').getByText(next, { exact: true }).waitFor();
        expect(await frame.getByRole('tabpanel').getByText(initial, { exact: true }).count()).toBe(0);
        await page.waitForFunction(value => document.querySelector<HTMLInputElement>('#configuration [name="active"]')?.value === value, active);
        const options = components.tabs.scenarios.find(scenario => scenario.id === id)!.options;
        const state = normalizeComponentState('tabs', { ...initialComponentState('tabs'), ...options, active });
        await showCode(page, true);
        expect(await page.locator('#generated-code').textContent()).toBe(componentCode('tabs', state));
        expect(await frame.locator('m-card').count()).toBe(1);
      }
    }
    const frame = await openScene(page, 'tabs');
    expect(await frame.locator('m-card').count()).toBe(0);
    expect(errors).toEqual([]);
  });
}, 180000);
