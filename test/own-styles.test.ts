import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { figuresOf } from '../src/server/component-properties';
import { exampleCode, ownStyles, withOwnStyles } from '../src/server/example-block';
import { componentSlugs } from '../src/shared/components';

// 2026-12-25: the carousel's and segmented button's apps, copied as shown, had no layout: the scaffold's and the
// segmented button's stylesheets are not in material/styles, and the vanilla code did not import them.
describe('vanilla code loads the stylesheets material/styles leaves out', () => {
  const dist = resolve(import.meta.dir, '../node_modules/material/dist');

  test('the list is the installed library\'s', () => {
    const main = readFileSync(resolve(dist, 'styles.css'), 'utf8');
    const apart = readdirSync(resolve(dist, 'styles')).filter(file => file.endsWith('.css')).map(file => file.slice(0, -4))
      .filter(name => existsSync(resolve(dist, 'components', name)) && !main.includes(`.mtrl-${name}`)
        && readFileSync(resolve(dist, `styles/${name}.css`), 'utf8').includes(`.mtrl-${name}`));
    expect(apart.sort()).toEqual([...ownStyles].sort());
  });

  test('every figure of the component pages', () => {
    let used = 0;
    for (const slug of componentSlugs) for (const figure of figuresOf(slug)) {
      for (const name of ownStyles) if (figure.vanilla.includes(`from 'material/components/${name}'`)) {
        used++;
        expect(figure.vanilla, `${slug} ${figure.at}`).toContain(`import 'material/styles/${name}';`);
      }
    }
    expect(used).toBeGreaterThan(4);
  });

  test('once, after material\'s imports; other code is left alone', () => {
    const code = exampleCode({ slug: 'segmented-button', config: { ariaLabel: 'View' }, handlers: [], actions: [] }).code.vanilla!;
    expect(code).toStartWith("import { createSegmentedButton } from 'material/components/segmented-button';\nimport 'material/styles/segmented-button';\n\n");
    expect(withOwnStyles(code)).toBe(code);
    const button = exampleCode({ slug: 'button', config: { text: 'Save' }, handlers: [], actions: [] }).code.vanilla!;
    expect(button).not.toContain('material/styles');
  });
});
