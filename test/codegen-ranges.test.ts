import { describe, expect, test } from 'bun:test';
import { elementMeta } from '../src/server/elements-meta';
import { exampleCode } from '../src/server/example-block';
import { frameworkCode, rangeExpression } from '../src/shared/frameworks';

const seq = (start: number, step: number, length: number) => Array.from({ length }, (_, i) => start + i * step);

describe('rangeExpression', () => {
  test('writes the four forms the brief names', () => {
    expect(rangeExpression(seq(0, 1, 24))).toBe('Array.from({ length: 24 }, (_, i) => i)');
    expect(rangeExpression(seq(1, 1, 24))).toBe('Array.from({ length: 24 }, (_, i) => i + 1)');
    expect(rangeExpression(seq(0, 10, 81))).toBe('Array.from({ length: 81 }, (_, i) => i * 10)');
    expect(rangeExpression(seq(100, 10, 81))).toBe('Array.from({ length: 81 }, (_, i) => 100 + i * 10)');
    expect(rangeExpression(seq(1000, 250, 33))).toBe('Array.from({ length: 33 }, (_, i) => 1000 + i * 250)');
  });

  test('needs at least eight values stepping by a constant, non-zero amount', () => {
    expect(rangeExpression(seq(0, 1, 7))).toBeUndefined();
    expect(rangeExpression(seq(0, 1, 8))).toBe('Array.from({ length: 8 }, (_, i) => i)');
    expect(rangeExpression([5, 5, 5, 5, 5, 5, 5, 5])).toBeUndefined();
    expect(rangeExpression([1, 2, 4, 8, 16, 32, 64, 128])).toBeUndefined();
  });

  test('decimals count only when every value is exactly its step from the start', () => {
    expect(rangeExpression(seq(0, 0.5, 12))).toBe('Array.from({ length: 12 }, (_, i) => i * 0.5)');
    expect(rangeExpression([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1])).toBeUndefined();
    expect(rangeExpression(seq(1.5, 0.25, 9))).toBe('Array.from({ length: 9 }, (_, i) => 1.5 + i * 0.25)');
  });

  test('strings, mixed lists and non-arrays stay as they are', () => {
    expect(rangeExpression(['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'])).toBeUndefined();
    expect(rangeExpression([1, 2, 3, 4, 5, 6, 7, '8'])).toBeUndefined();
    expect(rangeExpression('1,2,3')).toBeUndefined();
    expect(rangeExpression(undefined)).toBeUndefined();
  });
});

describe('an evenly spaced list in each framework', () => {
  const meta = elementMeta('scroll-fields')!;
  const config = { label: 'Hours', values: seq(1, 1, 24), value: '1' };
  const code = (framework: 'react' | 'vue' | 'svelte' | 'solid' | 'html') =>
    frameworkCode(framework, meta, config, { theme: 'baseline', mode: 'light' })!;

  test('React and Solid bind the expression in braces', () => {
    expect(code('react')).toContain('values={Array.from({ length: 24 }, (_, i) => i + 1)}');
    expect(code('solid')).toContain('values={Array.from({ length: 24 }, (_, i) => i + 1)}');
    expect(code('react')).not.toContain('values="1,2,3');
  });

  test('Vue binds it as an expression attribute', () => {
    expect(code('vue')).toContain(':values="Array.from({ length: 24 }, (_, i) => i + 1)"');
  });

  test('Svelte binds the expression in braces', () => {
    expect(code('svelte')).toContain('values={Array.from({ length: 24 }, (_, i) => i + 1)}');
  });

  test('HTML sets the property from its script and keeps no enumerated attribute', () => {
    const html = code('html');
    expect(html).toContain('scrollField.values = Array.from({ length: 24 }, (_, i) => i + 1);');
    expect(html).not.toContain('values="1,2,3');
  });

  test('Vanilla passes the expression to the factory', () => {
    const vanilla = exampleCode({ slug: 'scroll-fields', config: { label: 'Calories', values: seq(100, 10, 81), value: '100' }, handlers: [], actions: [] }).code.vanilla!;
    expect(vanilla).toContain('values: Array.from({ length: 81 }, (_, i) => 100 + i * 10)');
    expect(vanilla).not.toContain('100, 110');
  });
});
