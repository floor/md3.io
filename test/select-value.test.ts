import { expect, test } from 'bun:test';
import { sceneBrowser, openScene } from './select-scene-harness';
import { showCode, toggle } from '../scripts/panel-driver';
import { components, initialComponentState, normalizeComponentState } from '../src/shared/components';
import { selectValueOptions } from '../src/shared/content/select';

test('select values are validated against the current option set', () => {
  for (const [selectSet, value, expected] of [
    ['state', 'AZ', 'AZ'], ['state', 'banana', 'AK'], ['state', 'Vegan', 'AK'],
    ['diet', 'Vegan', 'Vegan'], ['diet', 'AZ', 'Nut-free'], ['diet', '--invalid', 'Nut-free'],
    ['default', 'banana', 'banana'], ['default', 'AZ', 'apple'], ['default', '', ''],
  ]) {
    const state = normalizeComponentState('select', { ...initialComponentState('select'), selectSet, value });
    expect(state.value).toBe(expected);
    expect(components.select.config(state).value).toBe(expected);
  }
  expect(selectValueOptions({ selectSet: 'state' }).map(option => option.value)).toEqual(['AL', 'AK', 'AZ']);
  expect(selectValueOptions({ selectSet: 'diet' }).map(option => option.value)).toEqual(['Gluten-free', 'Kosher', 'Nut-free', 'Vegan', 'Vegetarian']);
  expect(selectValueOptions({ selectSet: 'default' }).map(option => option.value)).toEqual(['', 'apple', 'banana', 'cherry']);
});

test('a live named select choice survives parent synchronization and appears in Code', async () => {
  await sceneBrowser(async page => {
    for (const [scenario, label, value] of [['state', 'State', 'AZ'], ['diet', 'Diet', 'Vegan']]) {
      const frame = await openScene(page, 'select', scenario);
      // From material 3.23 a required field's accessible name ends with its asterisk: the label, then optionally ' *'.
      const field = frame.getByRole('combobox', { name: new RegExp(`^${label}(?:\\s*\\*)?$`) });
      expect(await page.locator('#configuration [name="value"] m-select-option').evaluateAll(options => options.map(option => option.getAttribute('value'))))
        .toEqual(selectValueOptions({ selectSet: scenario }).map(option => option.value));
      await frame.locator('.mtrl-select').click();
      await frame.getByRole('option', { name: value, exact: true }).click();
      await page.waitForTimeout(1000);
      expect(await field.inputValue()).toBe(value);
      await toggle(page, 'required');
      await page.waitForTimeout(1000);
      expect(await field.inputValue()).toBe(value);
      await showCode(page, true);
      expect(await page.locator('#generated-code').textContent()).toMatch(new RegExp(`value:\\s*['"]${value}['"]`));
    }
  });
}, 120000);
