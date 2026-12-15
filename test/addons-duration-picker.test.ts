import { expect, test } from 'bun:test';
import { durationPickerComponent as component } from '../src/shared/content/duration-picker';

test('zero is a complete initial duration, distinct from an empty picker', () => {
  expect(component.config({ prefilled: true, seconds: '0' }).value).toBe(0);
  expect(component.config({ prefilled: false, seconds: '90' }).value).toBeNull();
});
test('initial durations respect the demo’s whole-second bounds', () => {
  const rest = component.config({ prefilled: true, seconds: '90' });
  expect(rest.value).toBe(90);
  expect(rest.max).toBe(7200);
  expect(component.config({ prefilled: true, seconds: '8000' }).value).toBe(7200);
  expect(component.config({ prefilled: true, seconds: '-1' }).value).toBe(0);
});
