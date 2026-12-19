// A block's controls (the owner, 2026-12-19: "the controls to modify in the toolbar on the top left. do not open a
// sheet"): material's floating toolbar in the block's top-left corner, holding material's own controls (select,
// slider, switch, text field), each setting an attribute of the figure's element (render.ts, `controls`); the figure
// changes as a control moves, and the Web Components code shown follows.
import createButton from 'material/components/button';
import createSelect from 'material/components/select';
import createSlider from 'material/components/slider';
import createSwitch from 'material/components/switch';
import createTextField from 'material/components/text-field';
import createToolbar from 'material/components/toolbar';
import { PLAYGROUND_CLASSES as C } from './constants';
import type { PlaygroundControl, PlaygroundControls } from './render';

type Parts = { element: HTMLElement; cleanups: (() => void)[] };

/** A tag's markup as the code view's highlighting has it (highlight.js's classes), for the code rewritten here. */
const highlighted = (html: string) => html.replace(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g, (_, slash: string | undefined, name: string | undefined, attributes: string | undefined, text: string | undefined) =>
  text !== undefined ? text
    : `<span class="hljs-tag">&lt;${slash}<span class="hljs-name">${name}</span>${(attributes ?? '').replace(/\s([^\s=]+)(?:="([^"]*)")?/g, (__, attribute: string, value: string | undefined) =>
      ` <span class="hljs-attr">${attribute}</span>${value === undefined ? '' : `=<span class="hljs-string">&quot;${value}&quot;</span>`}`)}&gt;</span>`);

/** The value a control shows for the element as it is. */
const current = (element: HTMLElement | null, item: PlaygroundControl): string | number | boolean | null => {
  const value = item.attribute ? element?.getAttribute(item.attribute) ?? null : null;
  if (item.kind === 'toggle') return value !== null;
  if (item.kind === 'range') {
    const number = Number(item.pair ? value?.split('-')[1] : value);
    return value !== null && Number.isFinite(number) ? number : item.initial ?? item.min ?? 0;
  }
  if (item.kind === 'select') {
    const index = (item.options ?? []).findIndex(option => option.set
      ? Object.entries(option.set).every(([name, wanted]) => (element?.getAttribute(name) ?? null) === wanted)
      : value === (option.value ?? null));
    return index < 0 ? null : String(index);
  }
  return value ?? '';
};

/** A seed of six letters and digits, for "New seed". */
const newSeed = () => Math.random().toString(36).slice(2, 8);

/** The controls' toolbar (render.ts `controls`, its place a `.playground__controls` in the top-start corner). */
export const withControls = <T extends Parts>(component: T): T => {
  const block = component.element;
  const place = block.querySelector<HTMLElement>(`:scope > .${C.CORNER} > .${C.CONTROLS}`);
  // The controls themselves, or `#id`: those written once in the page for many blocks (render.ts controlsScript).
  const source = place?.dataset.playgroundControls ?? 'null';
  const spec = place ? JSON.parse(source.startsWith('#') ? document.getElementById(source.slice(1))?.textContent ?? 'null' : source) as PlaygroundControls | null : null;
  if (!place || !spec) return component;
  const target = () => block.querySelector<HTMLElement>(spec.target);

  // The Web Components code shown, with the element's attributes as they are now.
  const rewriteCode = (changes: Record<string, string | null>) => {
    for (const pre of block.querySelectorAll<HTMLElement>(`.${C.CODE_VIEW} pre[data-framework="html"]`)) {
      const template = document.createElement('template');
      template.innerHTML = pre.textContent ?? '';
      const element = template.content.firstElementChild;
      if (!element) continue;
      for (const [name, value] of Object.entries(changes)) { if (value === null) element.removeAttribute(name); else element.setAttribute(name, value); }
      const holder = pre.firstElementChild?.localName === 'code' ? pre.firstElementChild : pre;
      holder.innerHTML = highlighted(element.outerHTML);
    }
  };
  const set = (changes: Record<string, string | null>) => {
    const element = target();
    if (!element) return;
    for (const [name, value] of Object.entries(changes)) { if (value === null) element.removeAttribute(name); else element.setAttribute(name, value); }
    rewriteCode(changes);
  };

  const items: HTMLElement[] = [];
  const destroys: (() => void)[] = [];
  const element = target();
  for (const item of spec.items) {
    const value = current(element, item);
    if (item.kind === 'select') {
      const options = item.options ?? [];
      const select = createSelect({ label: item.label, variant: 'outlined', density: 'compact', options: options.map((option, index) => ({ id: String(index), text: option.label })), ...(value === null ? {} : { value: String(value) }) });
      select.on('change', () => {
        const option = options[Number(select.getValue())];
        if (option) set(option.set ?? { [item.attribute!]: option.value ?? null });
      });
      items.push(select.element); destroys.push(() => select.destroy());
    } else if (item.kind === 'range') {
      const min = item.min ?? 0;
      const slider = createSlider({ label: item.label, min, max: item.max ?? 100, step: item.step ?? 1, value: Number(value), showValue: true });
      slider.on('input', () => { const number = slider.getValue(); set({ [item.attribute!]: item.pair ? `${Math.max(min, Math.round(number / 2))}-${number}` : String(number) }); });
      items.push(slider.element); destroys.push(() => slider.destroy());
    } else if (item.kind === 'toggle') {
      const toggle = createSwitch({ label: item.label, checked: Boolean(value) });
      toggle.on('change', () => set({ [item.attribute!]: toggle.getValue() ? item.on ?? '' : null }));
      items.push(toggle.element); destroys.push(() => toggle.destroy());
    } else {
      const field = createTextField({ label: item.label, variant: 'outlined', density: 'compact', value: String(value) });
      field.on('input', () => set({ [item.attribute!]: field.getValue().trim() || null }));
      items.push(field.element); destroys.push(() => field.destroy());
      // The seed's own action: another drawing of the same pattern.
      if (item.attribute === 'data-seed') {
        const shuffle = createButton({ text: 'New seed', variant: 'text' });
        const onShuffle = () => { const seed = newSeed(); field.setValue(seed); set({ [item.attribute!]: seed }); };
        shuffle.element.addEventListener('click', onShuffle);
        items.push(shuffle.element); destroys.push(() => { shuffle.element.removeEventListener('click', onShuffle); shuffle.destroy(); });
      }
    }
  }
  const toolbar = createToolbar({ variant: 'floating', placement: 'none', ariaLabel: 'Pattern controls', items, class: 'playground__toolbar' });
  place.append(toolbar.element);
  component.cleanups.push(() => { for (const destroy of destroys) destroy(); toolbar.element.remove(); });
  return component;
};
