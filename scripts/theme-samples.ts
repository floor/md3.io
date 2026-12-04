import assert from 'node:assert/strict';
import { componentCode, elementConfig, initialComponentState, type ComponentSlug } from '../src/shared/components';
import { FRAMEWORKS, frameworkCode, type Framework } from '../src/shared/frameworks';
import { elementMeta } from '../src/server/elements-meta';

export function defaultSample(slug: ComponentSlug, mode: 'light' | 'dark', framework: Framework): string {
  const state = { ...initialComponentState(slug), theme: 'baseline', mode };
  if (framework === 'vanilla') return componentCode(slug, state);
  const meta = elementMeta(slug);
  assert.ok(meta, `${slug}: missing element metadata`);
  return frameworkCode(framework, meta, elementConfig(slug, state), { theme: 'baseline', mode });
}

export function assertPropertySamples(html: string, page: string): number {
  type Sample = { framework: string | null; options: string | null; text: string };
  type Figure = { codeId?: string | null; samples: Sample[] };
  const expected = FRAMEWORKS.map(({ id }) => id);
  const figures: Figure[] = [];
  let figure: Figure;
  let sample: Sample;
  new HTMLRewriter()
    // Start from the figure so an absent code panel fails too.
    .on('.playground-group > .playground', {
      element() {
        figure = { samples: [] };
        figures.push(figure);
      },
    })
    .on('.playground-group > .playground > .playground__code', {
      element(element) { figure.codeId = element.getAttribute('id'); },
    })
    .on('.playground-group > .playground > .playground__code > pre', {
      element(element) {
        sample = { framework: element.getAttribute('data-framework'), options: element.getAttribute('data-options'), text: '' };
        figure.samples.push(sample);
      },
      text(chunk) { sample.text += chunk.text; },
    })
    .transform(html);

  assert.ok(figures.length, `${page}: no playground figures`);
  for (const [index, { codeId, samples }] of figures.entries()) {
    const name = `${page} ${codeId ?? `figure ${index + 1}`}`;
    // With option buttons (render.ts), every framework for each set of options on.
    for (const options of new Set(samples.map(sample => sample.options))) {
      assert.deepEqual(samples.filter(sample => sample.options === options).map(({ framework }) => framework), expected,
        `${name}${options === null ? '' : ` (options "${options}")`}: expected every framework snippet`);
    }
    for (const { framework, text } of samples) {
      assert.ok(text.trim(), `${name} ${framework}: empty snippet`);
      assert.doesNotMatch(text, /material\/theme|applyScheme|createSchemeByName|dataset\.theme|data-theme|Theme choice/,
        `${name} ${framework}: a theme in a property figure`);
    }
  }
  return figures.reduce((total, { samples }) => total + samples.length, 0);
}
