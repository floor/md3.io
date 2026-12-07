import { expect, test } from 'bun:test';
import { sceneBrowser, openScene, captureScene } from './scenario-scene-harness';
import { componentCode, initialComponentState, normalizeComponentState, components } from '../src/shared/components';
import { showCode, toggle } from '../scripts/panel-driver';

test('radio scenes apply the live choice and keep controls and code working at both widths', async () => {
  await sceneBrowser(async page => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const rows = [
      ['express-delivery', 'Delivery for your order', 'Confirm delivery', 'Standard', 'standard', 'Delivery confirmed'],
      ['catalog-sort', 'Sort hiking gear', 'Apply sort', 'Lowest price', 'lowest-price', 'Results sorted'],
      ['phone-ringtone', 'Incoming calls', 'Save ringtone', 'Luna', 'luna', 'Ringtone saved'],
      ['app-language', 'App language', 'Apply language', 'Spanish', 'es', 'Language applied'],
      ['notifications', 'Notifications', 'Save preference', 'Turn off notifications', 'off', 'Preference saved'],
    ];
    for (const width of [1024, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [id, title, action, label, value, confirmation] of rows) {
        const frame = await openScene(page, 'radios', id);
        expect(await frame.getByText(title, { exact: true }).count()).toBe(1);
        expect(await frame.getByRole('button', { name: action, exact: true }).count()).toBe(1);
        const card = await frame.locator('m-card').boundingBox();
        const viewport = await frame.locator('body').boundingBox();
        expect(card && viewport && card.x >= viewport.x && card.x + card.width <= viewport.x + viewport.width + 1).toBe(true);
        const actionBox = await frame.getByRole('button', { name: action, exact: true }).boundingBox();
        expect(actionBox && viewport && actionBox.y + actionBox.height <= viewport.y + viewport.height + 1).toBe(true);
        await captureScene(page, 'radios', id, width);
        await frame.getByText(label, { exact: true }).click();
        expect(await frame.getByRole('radio', { name: label, exact: true }).isChecked()).toBe(true);
        await page.waitForFunction(wanted => document.querySelector<HTMLInputElement>('#configuration [name="value"]')?.value === wanted, value);
        await frame.getByRole('button', { name: action, exact: true }).click();
        expect(await frame.getByRole('status').textContent()).toBe(`${confirmation}: ${label}`);
        const options = components.radios.scenarios.find(scenario => scenario.id === id)!.options;
        const state = normalizeComponentState('radios', { ...initialComponentState('radios'), ...options, value });
        await showCode(page, true);
        expect(await page.locator('#generated-code').textContent()).toBe(componentCode('radios', state));
      }
    }
    let frame = await openScene(page, 'radios', 'express-delivery');
    await toggle(page, 'disabled');
    await page.waitForTimeout(1000);
    expect(await frame.getByRole('button', { name: 'Confirm delivery' }).isDisabled()).toBe(true);
    expect(await frame.getByRole('radio').first().isDisabled()).toBe(true);
    frame = await openScene(page, 'radios');
    expect(await frame.locator('m-card').count()).toBe(0);
    expect(errors).toEqual([]);
  });
}, 300000);
