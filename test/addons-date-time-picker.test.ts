import { expect, test } from 'bun:test';
import { dateTimePickerComponent as component } from '../src/shared/content/date-time-picker';

const config = (date: string, time: string) => component.config({ date, time });
test('initial date-time is empty until a complete valid civil value is supplied', () => {
  expect(config('', '').value).toBeNull();
  expect(config('2027-04-14', '').value).toBeNull();
  expect(config('2027-02-29', '09:00').value).toBeNull();
  expect(config('2028-02-29', '09:00').value).toBe('2028-02-29T09:00');
  expect(config('2027-04-14', '24:00').value).toBeNull();
});
test('preserves local wall time and the factory’s supported Gregorian years', () => {
  expect(config('2027-03-14', '02:30').value).toBe('2027-03-14T02:30');
  expect(config('0099-04-14', '09:00').value).toBe('0099-04-14T09:00');
  expect(config('0000-04-14', '09:00').value).toBeNull();
});
