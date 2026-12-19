// A block's Tune sheet (the owner, 2026-12-19: "add some controls to change the properties"): its Tune button opens
// material's standard side sheet beside the page, which leaves the page usable, so the figure stays in view and
// changes as a control moves. The controls are material's own (select, slider, text field, switch), each setting an
// attribute of the figure's element (render.ts, `controls`); the Web Components code shown follows. One sheet for
// the page: another block's Tune button fills it with that block's controls.
import createSelect from 'material/components/select';
import createSideSheet from 'material/components/side-sheet';
import createSlider from 'material/components/slider';
import createSwitch from 'material/components/switch';
import createTextField from 'material/components/text-field';
import { PLAYGROUND_CLASSES as C } from './constants';
import type { PlaygroundControl, PlaygroundControls } from './render';

type Sheet = ReturnType<typeof createSideSheet>;
type Parts = { element: HTMLElement; cleanups: (() => void)[] };

/** The page's sheet, the block it shows the controls of, and how to let that block go. */
let sheet: Sheet | null = null;
let owner: { block: HTMLElement; release: () => void } | null = null;

const sheetOf = (): Sheet => {
  if (sheet?.element.isConnected) return sheet;
  sheet = createSideSheet({ variant: 'standard', position: 'end', detached: true, closeButton: true, width: 320, title: 'Tune', class: 'playground-controls-sheet' });
  document.body.append(sheet.element);
  sheet.on('close', () => { owner?.release(); owner = null; });
  return sheet;
};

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

/**
 * The Tune button (render.ts `controls`, made an icon button by withTools): pressed while the sheet shows this
 * block's controls.
 */
export const withControls = <T extends Parts>(component: T): T => {
  const block = component.element;
  const button = block.querySelector<HTMLElement>(`:scope > .${C.CORNER} > .${C.CONTROLS}`);
  // The controls themselves, or `#id`: those written once in the page for many blocks (render.ts controlsScript).
  const source = button?.dataset.playgroundControls ?? 'null';
  const spec = button ? JSON.parse(source.startsWith('#') ? document.getElementById(source.slice(1))?.textContent ?? 'null' : source) as PlaygroundControls | null : null;
  if (!button || !spec) return component;
  const target = () => block.querySelector<HTMLElement>(spec.target);
  const title = (button.getAttribute('aria-label') ?? 'Tune').replace(/^Tune the /, 'Tune: ');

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

  /** The controls for the element as it is now, and how to take them down. */
  const build = () => {
    const form = document.createElement('div');
    form.className = 'playground-controls';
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
        form.append(select.element); destroys.push(() => select.destroy());
      } else if (item.kind === 'range') {
        const min = item.min ?? 0;
        const slider = createSlider({ label: item.label, min, max: item.max ?? 100, step: item.step ?? 1, value: Number(value), showValue: true });
        const write = () => { const number = slider.getValue(); set({ [item.attribute!]: item.pair ? `${Math.max(min, Math.round(number / 2))}-${number}` : String(number) }); };
        slider.on('input', write);
        form.append(slider.element); destroys.push(() => slider.destroy());
      } else if (item.kind === 'toggle') {
        const toggle = createSwitch({ label: item.label, checked: Boolean(value) });
        toggle.on('change', () => set({ [item.attribute!]: toggle.getValue() ? item.on ?? '' : null }));
        form.append(toggle.element); destroys.push(() => toggle.destroy());
      } else {
        const field = createTextField({ label: item.label, variant: 'outlined', density: 'compact', value: String(value) });
        field.on('input', () => set({ [item.attribute!]: field.getValue().trim() || null }));
        form.append(field.element); destroys.push(() => field.destroy());
      }
    }
    return { form, destroy: () => { for (const destroy of destroys) destroy(); } };
  };

  let built: ReturnType<typeof build> | null = null;
  const release = () => { button.setAttribute('aria-pressed', 'false'); built?.destroy(); built = null; };
  const open = () => {
    const page = sheetOf();
    if (owner && owner.block !== block) owner.release();
    built?.destroy();
    built = build();
    owner = { block, release };
    page.setTitle(title).setContent(built.form);
    button.setAttribute('aria-pressed', 'true');
    if (!page.isOpen()) page.open();
  };
  const onClick = () => {
    if (owner?.block === block && sheet?.isOpen()) sheet.close();
    else open();
  };
  button.addEventListener('click', onClick);
  component.cleanups.push(() => {
    button.removeEventListener('click', onClick);
    if (owner?.block === block) { sheet?.close(); owner = null; }
    release();
  });
  return component;
};
