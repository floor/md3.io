import assert from 'node:assert/strict';
import { componentCode, elementConfig, initialComponentState, type ComponentSlug } from '../src/shared/components';
import { FRAMEWORKS, frameworkCode, type Framework } from '../src/shared/frameworks';
import { elementMeta } from '../src/server/elements-meta';
import { playgroundCodePayload } from '../src/server/component-properties';

export function defaultSample(slug: ComponentSlug, mode: 'light' | 'dark', framework: Framework): string {
  const state = { ...initialComponentState(slug), theme: 'baseline', mode };
  if (framework === 'vanilla') return componentCode(slug, state);
  const meta = elementMeta(slug);
  assert.ok(meta, `${slug}: missing element metadata`);
  return frameworkCode(framework, meta, elementConfig(slug, state), { theme: 'baseline', mode });
}

export function assertPropertySamples(html: string, page: string): number {
  type Sample = { framework: string | null; options: string | null; text: string };
  type Figure = { codeId?: string | null; codeUrl?: string | null; samples: Sample[] };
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
      element(element) {
        figure.codeId = element.getAttribute('id');
        figure.codeUrl = element.getAttribute('data-code-url');
      },
    })
    .on('.playground-group > .playground > .playground__code > pre', {
      element(element) {
        sample = { framework: element.getAttribute('data-framework'), options: element.getAttribute('data-options'), text: '' };
        figure.samples.push(sample);
      },
      text(chunk) { sample.text += chunk.text; },
    })
    .transform(html);

  const stripHtml = (value: string) => value.replace(/<[^>]+>/g, '')
    .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#x27;', "'").replaceAll('&amp;', '&');
  for (const fig of figures) {
    if (!fig.samples.length && fig.codeUrl) {
      const match = /^\/api\/playground-code\/([a-z-]+)\/([a-z0-9-]+)\.([a-f0-9]{10})\.json$/.exec(fig.codeUrl);
      assert.ok(match, `${page} ${fig.codeId ?? ''}: invalid data-code-url ${fig.codeUrl}`);
      const payload = playgroundCodePayload(match[1]!, match[2]!);
      assert.ok(payload && payload.hash === match[3]!, `${page} ${fig.codeId ?? ''}: missing payload for ${fig.codeUrl}`);
      for (const item of payload.codes) {
        fig.samples.push({ framework: item.framework, options: item.options ?? null, text: stripHtml(item.html) });
      }
    }
  }

  assert.ok(figures.length, `${page}: no playground figures`);
  for (const [index, { codeId, samples }] of figures.entries()) {
    const name = `${page} ${codeId ?? `figure ${index + 1}`}`;
    assert.ok(samples.length > 0, `${name}: expected every framework snippet`);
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
