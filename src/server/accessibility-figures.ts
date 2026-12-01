// The figures of an Accessibility page (accessibility.ts): the component to try, the order of the focus, and the areas
// that can be pressed. src/client/catalog/marks.ts draws the numbers and the outlines on what it measures.
import { accessibilitySpec, type AccessibilityFigure } from './accessibility';
import { playgroundOf, valueFigure } from './component-properties';
import { escapeHTML } from './content';

function stage(slug: string, marks: 'focus' | 'targets', figures: AccessibilityFigure[]): string {
  const spec = accessibilitySpec(slug)!;
  const values = figures.map(({ name, dir, set, stops, start, measure, passive }, index) => {
    const value = { ...spec.figure, content: { ...spec.figure.content!, ...set } };
    const markup = valueFigure(slug, value, `a11y-${slug}-${marks}-${index + 1}`);
    const surface = passive ? `<div class="marks__surface" inert aria-hidden="true">${markup}</div>` : markup;
    const focus = marks === 'focus';
    const scene = focus ? `<div class="marks__scene">${surface}</div>` : surface;
    return `<figure class="property-value marks__value"${focus ? ` style="--focus-stops:${stops}"` : ''}${dir ? ` dir="${dir}"` : ''}${start ? ` data-marks-start="${escapeHTML(start)}"` : ''}${measure ? ` data-marks-measure="${escapeHTML(measure)}"` : ''}>${scene}<figcaption dir="ltr">${escapeHTML(name)}</figcaption></figure>`;
  });
  return `<div class="catalog-visual catalog-visual--${slug} property-stage marks" data-marks="${marks}">${values.join('')}</div>`;
}

/** The tab's HTML with its figures in place of their comments. */
export function withFigures(slug: string, html: string): string {
  const spec = accessibilitySpec(slug);
  if (!spec) return html;
  return html.replace(/<!-- figure: (\w+) -->/g, (_, name: string) =>
    name === 'keyboard' ? `<div data-accessibility-figure>${playgroundOf(slug, spec.figure, 'playground-accessibility')}</div>`
      : name === 'focus' ? stage(slug, 'focus', spec.focus!.figures)
      : name === 'targets' ? stage(slug, 'targets', spec.targets!.figures) : '');
}
