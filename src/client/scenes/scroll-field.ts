import createScrollField, { type ScrollFieldComponent, type ScrollFieldConfig, type ScrollFieldValue } from 'material/components/scroll-field';
import 'material/elements/css/card';
import 'material/elements/css/divider';
import 'material/elements/css/list';
import { defineCard, defineDivider, defineList } from 'material/elements';
import { components, type ComponentState } from '../../shared/components';

interface DemoSpec {
  id: string;
  title: string;
  config: ScrollFieldConfig;
}

export function createScrollFieldScene(state: ComponentState, message: (text: string) => void) {
  // On /preview/scroll-fields/ (the Playground iframe), drive a single live field from the property panel.
  if (location.pathname !== '/preview/scroll-field/') {
    const config = components['scroll-fields'].config(state);
    const field = createScrollField({
      ...config,
      onChange: (e) => message(`Committed: ${config.format ? config.format(e.value) : String(e.value)}`),
    });
    return field;
  }

  defineCard();
  defineDivider();
  defineList();

  const root = document.createElement('div');
  root.className = 'scroll-field-demo';
  root.style.cssText = 'display:grid;gap:20px;width:min(100%, 960px);padding:24px;box-sizing:border-box;';

  const demos: DemoSpec[] = [
    {
      id: 'numbers',
      title: 'Numbers 0–59',
      config: {
        label: 'Minutes',
        values: Array.from({ length: 60 }, (_, i) => i),
        value: 15,
        size: 'small',
        format: (v) => String(v).padStart(2, '0'),
      },
    },
    {
      id: 'loop',
      title: 'Loop (wraps around)',
      config: {
        label: 'Hour (loop)',
        values: Array.from({ length: 12 }, (_, i) => i + 1),
        value: 12,
        loop: true,
        size: 'small',
        format: (v) => String(v).padStart(2, '0'),
      },
    },
    {
      id: 'decimals',
      title: 'Decimals',
      config: {
        label: 'Weight (kg)',
        values: Array.from({ length: 101 }, (_, i) => Number((i * 0.1).toFixed(1))),
        value: 2.5,
        size: 'medium',
        inputMode: 'decimal',
        format: (v) => Number(v).toFixed(1),
      },
    },
    {
      id: 'strings',
      title: 'Strings',
      config: {
        label: 'Size',
        values: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
        value: 'M',
        size: 'medium',
        loop: true,
      },
    },
    {
      id: 'large-list',
      title: '10,000-value list',
      config: {
        label: 'Item (0–9,999)',
        values: Array.from({ length: 10_000 }, (_, i) => i),
        value: 5000,
        size: 'large',
        format: (v) => Number(v).toLocaleString('en'),
      },
    },
    {
      id: 'text-input',
      title: 'Text-input mode',
      config: {
        label: 'Direct input',
        values: Array.from({ length: 100 }, (_, i) => i),
        value: 42,
        mode: 'input',
        textInput: true,
        size: 'medium',
        inputMode: 'numeric',
      },
    },
  ];

  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit, minmax(240px, 1fr));gap:16px;align-items:stretch;';

  const list = document.createElement('m-list');
  const fields: ScrollFieldComponent[] = [];

  for (const demo of demos) {
    const card = document.createElement('m-card');
    card.setAttribute('variant', 'outlined');
    card.dataset.demo = demo.id;
    card.style.cssText = 'display:block;';

    const inner = document.createElement('div');
    inner.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:12px;padding:16px;';

    const heading = document.createElement('div');
    heading.textContent = demo.title;
    heading.style.cssText = 'font:500 14px/20px var(--mtrl-ref-typeface-plain, Roboto, sans-serif);color:var(--mtrl-sys-color-on-surface-variant);';

    const status = document.createElement('m-list-item');
    status.setAttribute('headline', demo.title);
    status.dataset.statusFor = demo.id;
    const formatValue = (value: ScrollFieldValue) => (demo.config.format ? demo.config.format(value) : String(value));
    const initialText = demo.config.value !== undefined ? formatValue(demo.config.value) : '';
    status.setAttribute('supporting-text', `Value: ${initialText}`);
    list.append(status);

    const field = createScrollField({
      ...demo.config,
      onInput: (e) => {
        status.setAttribute('supporting-text', `Live: ${formatValue(e.value)} (index ${e.index})`);
      },
      onChange: (e) => {
        status.setAttribute('supporting-text', `Committed: ${formatValue(e.value)} (index ${e.index})`);
        message(`${demo.title}: ${formatValue(e.value)}`);
      },
    });
    field.element.dataset.field = demo.id;
    fields.push(field);

    inner.append(heading, field.element);
    card.append(inner);
    grid.append(card);
  }

  const divider = document.createElement('m-divider');
  const summaryCard = document.createElement('m-card');
  summaryCard.setAttribute('variant', 'filled');
  summaryCard.append(list);

  root.append(grid, divider, summaryCard);

  return {
    element: root,
    destroy: () => {
      for (const field of fields) field.destroy();
    },
  };
}
