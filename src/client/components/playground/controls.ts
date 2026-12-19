// A block's controls (the owner, 2026-12-19: "just a button kind, colours, that open a menu dense. and also a button
// for the seed"): material's buttons in the block's top-left corner, each opening material's dense menu of choices;
// a choice sets attributes of the figure's element (render.ts, `controls`), the figure changes, and the Web
// Components code shown follows. The seed's button draws the same pattern again with another seed.
import createButton from 'material/components/button';
import createMenu from 'material/components/menu';
import { PLAYGROUND_CLASSES as C } from './constants';
import type { PlaygroundControl, PlaygroundControls } from './render';

type Parts = { element: HTMLElement; cleanups: (() => void)[] };
type Changes = Record<string, string | null>;

/** A tag's markup as the code view's highlighting has it (highlight.js's classes), for the code rewritten here. */
const highlighted = (html: string) => html.replace(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g, (_, slash: string | undefined, name: string | undefined, attributes: string | undefined, text: string | undefined) =>
  text !== undefined ? text
    : `<span class="hljs-tag">&lt;${slash}<span class="hljs-name">${name}</span>${(attributes ?? '').replace(/\s([^\s=]+)(?:="([^"]*)")?/g, (__, attribute: string, value: string | undefined) =>
      ` <span class="hljs-attr">${attribute}</span>${value === undefined ? '' : `=<span class="hljs-string">&quot;${value}&quot;</span>`}`)}&gt;</span>`);

/** What a choice changes: the attributes it sets, or its value for the control's one attribute. */
const changesOf = (item: PlaygroundControl, option: NonNullable<PlaygroundControl['options']>[number]): Changes =>
  option.set ?? (item.attribute ? { [item.attribute]: option.value ?? null } : {});

/** The choice the element shows now (its index), or null: none of them. */
const chosen = (element: HTMLElement | null, item: PlaygroundControl): string | null => {
  const index = (item.options ?? []).findIndex(option =>
    Object.entries(changesOf(item, option)).every(([name, value]) => (element?.getAttribute(name) ?? null) === value));
  return index < 0 ? null : String(index);
};

/** A seed of six letters and digits, for the seed's button. */
const newSeed = () => Math.random().toString(36).slice(2, 8);

/** The controls' buttons (render.ts `controls`, their place a `.playground__controls` in the top-start corner). */
export const withControls = <T extends Parts>(component: T): T => {
  const block = component.element;
  const place = block.querySelector<HTMLElement>(`:scope > .${C.CORNER} > .${C.CONTROLS}`);
  // The controls themselves, or `#id`: those written once in the page for many blocks (render.ts controlsScript).
  const source = place?.dataset.playgroundControls ?? 'null';
  const spec = place ? JSON.parse(source.startsWith('#') ? document.getElementById(source.slice(1))?.textContent ?? 'null' : source) as PlaygroundControls | null : null;
  if (!place || !spec) return component;
  const target = () => block.querySelector<HTMLElement>(spec.target);

  // The Web Components code shown, with the element's attributes as they are now.
  const rewriteCode = (changes: Changes) => {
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
  const set = (changes: Changes) => {
    const element = target();
    if (!element) return;
    for (const [name, value] of Object.entries(changes)) { if (value === null) element.removeAttribute(name); else element.setAttribute(name, value); }
    rewriteCode(changes);
  };

  const destroys: (() => void)[] = [];
  for (const item of spec.items) {
    const button = createButton({ text: item.label, variant: 'tonal', size: 'xs' });
    place.append(button.element);
    if (item.kind === 'seed') {
      const shuffle = () => set({ [item.attribute ?? 'data-seed']: newSeed() });
      button.element.addEventListener('click', shuffle);
      destroys.push(() => { button.element.removeEventListener('click', shuffle); button.destroy(); });
      continue;
    }
    const options = item.options ?? [];
    const menu = createMenu({
      opener: button.element, density: -3, selectedIndicator: 'check', ariaLabel: item.label,
      items: options.map((option, index) => ({ id: String(index), text: option.label })),
      on: { select: ({ item: picked }) => { const option = options[Number(picked.id)]; if (option) set(changesOf(item, option)); } },
    });
    // The current choice checked when the menu opens: another control may have changed the element.
    menu.on('open', () => menu.setSelected(chosen(target(), item)));
    destroys.push(() => { menu.destroy(); button.destroy(); });
  }
  component.cleanups.push(() => { for (const destroy of destroys) destroy(); place.replaceChildren(); });
  return component;
};
