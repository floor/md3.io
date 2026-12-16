import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import {
  CELSIUS_VALUES,
  FAHRENHEIT_VALUES,
  convertTemperature,
  formatTempReadout,
  wireScrollTempDemo,
  type ScrollFieldValueHost,
} from '../src/client/catalog/scroll-fields';

class FakeScrollField extends EventTarget implements ScrollFieldValueHost {
  value?: string | number;
  values?: readonly (string | number)[];
  private attrs: Record<string, string>;
  constructor(initial: { value: string | number; values: readonly (string | number)[] }) {
    super();
    this.value = initial.value;
    this.values = [...initial.values];
    this.attrs = { value: String(initial.value) };
  }
  getAttribute(name: string): string | null {
    return this.attrs[name] ?? null;
  }
}

describe('scroll-fields Overview temperature demo', () => {
  test('converts °F ↔ °C accurately and clamps at range bounds', () => {
    expect(convertTemperature(72, '°F', '°C')).toBe(22);
    expect(convertTemperature(22, '°C', '°F')).toBe(72);
    expect(convertTemperature(50, '°F', '°C')).toBe(10);
    expect(convertTemperature(100, '°F', '°C')).toBe(38);
    expect(convertTemperature(10, '°C', '°F')).toBe(50);
    expect(convertTemperature(38, '°C', '°F')).toBe(100);
    expect(formatTempReadout(72, '°F')).toBe('72 °F · 22 °C');
    expect(formatTempReadout(22, '°C')).toBe('22 °C · 72 °F');
  });

  test('switches value list, re-centres value, and updates readout on unit and temp changes', () => {
    const temp = new FakeScrollField({ value: 72, values: FAHRENHEIT_VALUES });
    const unit = new FakeScrollField({ value: '°F', values: ['°F', '°C'] });
    const readout = { textContent: '' };

    wireScrollTempDemo(temp, unit, readout);
    expect(readout.textContent).toBe('72 °F · 22 °C');

    unit.value = '°C';
    unit.dispatchEvent(new Event('change'));
    expect(temp.values).toEqual([...CELSIUS_VALUES]);
    expect(temp.value).toBe(22);
    expect(readout.textContent).toBe('22 °C · 72 °F');

    temp.value = 30;
    temp.dispatchEvent(new Event('change'));
    expect(readout.textContent).toBe('30 °C · 86 °F');

    unit.value = '°F';
    unit.dispatchEvent(new Event('change'));
    expect(temp.values).toEqual([...FAHRENHEIT_VALUES]);
    expect(temp.value).toBe(86);
    expect(readout.textContent).toBe('86 °F · 30 °C');
  });

  test('server-renders both scroll fields and the initial readout on /components/scroll-fields/', async () => {
    const html = await (await handleRequest(new Request('http://md3.test/components/scroll-fields/'))).text();
    expect(html).toContain('data-scroll-temp-demo');
    expect(html).toContain('data-scroll-temp-value=""');
    expect(html).toContain('data-scroll-temp-unit=""');
    expect(html).toContain('data-scroll-temp-readout');
    expect(html).toContain('>72 °F · 22 °C</output>');
    const start = html.indexOf('data-scroll-temp-demo');
    const end = html.indexOf('</output>', start);
    const slice = html.slice(start, end);
    expect(slice.match(/<m-scroll-field\b[^>]*><template shadowrootmode="open"/g)?.length).toBe(2);
  });
});
