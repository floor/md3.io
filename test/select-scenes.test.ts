import { expect, test } from 'bun:test';
import { sceneBrowser, openScene, captureScene } from './select-scene-harness';
import { showCode, toggle } from '../scripts/panel-driver';

test('select scenes save the live choice and keep the field and code usable at both widths', async () => {
  await sceneBrowser(async page => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const width of [1024, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [id, title, label, action, value, message] of [
        ['state', 'Delivery address', 'State', 'Save address', 'AZ', 'Address saved'],
        ['diet', 'Meal for your flight', 'Diet', 'Save meal preference', 'Vegan', 'Meal preference saved'],
      ]) {
        const frame = await openScene(page, 'select', id);
        expect(await frame.getByText(title, { exact: true }).count()).toBe(1);
        const card = await frame.locator('m-card').boundingBox();
        const body = await frame.locator('body').boundingBox();
        const actionBox = await frame.getByRole('button', { name: action, exact: true }).boundingBox();
        const fieldBox = await frame.locator('.mtrl-select').boundingBox();
        expect(card && body && card.x >= body.x && card.x + card.width <= body.x + body.width + 1).toBe(true);
        expect(fieldBox && card && fieldBox.x >= card.x && fieldBox.x + fieldBox.width <= card.x + card.width).toBe(true);
        expect(actionBox && body && actionBox.y + actionBox.height <= body.y + body.height + 1).toBe(true);
        await captureScene(page, 'select', id, width);
        await frame.locator('.mtrl-select').click();
        await frame.getByRole('option', { name: value, exact: true }).waitFor();
        await page.waitForTimeout(1000);
        if (width === 1024) await captureScene(page, 'select', `${id}-open`, width);
        const menu = await frame.getByRole('listbox').boundingBox();
        const popupViewport = await page.locator('#preview').boundingBox();
        expect(menu && popupViewport && menu.x >= popupViewport.x && menu.x + menu.width <= popupViewport.x + popupViewport.width + 1, JSON.stringify({ menu, popupViewport })).toBe(true);
        expect(menu && popupViewport && menu.y >= popupViewport.y && menu.y + menu.height <= popupViewport.y + popupViewport.height + 1, JSON.stringify({ menu, popupViewport })).toBe(true);
        await frame.getByRole('option', { name: value, exact: true }).click();
        await page.waitForTimeout(1000);
        expect(await frame.getByRole('combobox', { name: label, exact: true }).inputValue()).toBe(value);
        await frame.getByRole('button', { name: action, exact: true }).click();
        expect(await frame.getByRole('status').textContent()).toBe(`${message}: ${value}`);
        await showCode(page, true);
        expect(await page.locator('#generated-code').textContent()).toMatch(new RegExp(`value:\\s*['"]${value}['"]`));
      }
    }
    let frame = await openScene(page, 'select', 'state');
    await toggle(page, 'disabled');
    await page.waitForTimeout(1000);
    expect(await frame.getByRole('button', { name: 'Save address' }).isDisabled()).toBe(true);
    expect(await frame.getByRole('combobox', { name: 'State', exact: true }).isDisabled()).toBe(true);
    frame = await openScene(page, 'select');
    expect(await frame.locator('m-card').count()).toBe(0);
    expect(errors).toEqual([]);
  });
}, 180000);
