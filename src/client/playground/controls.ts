// A block's controls (the owner, 2026-12-19: "a button kind, colours, that open a menu dense. and also a button for the
// seed"; "use the icon buttons like in the other playgrounds, they disappear on mouse leave, same size"): material's
// icon buttons in the block's top-left corner, made like its other corner buttons (withTools), each opening material's
// dense menu of choices; a choice sets attributes of the figure's element (render.ts, `controls`), the figure
// changes, and the Web Components code shown follows. The seed's button draws the pattern again with another seed.
import createIconButton from 'material/components/icon-button';
import createMenu from 'material/components/menu';
import type { ResolvedPlaygroundConfig } from './config';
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

/** The controls' buttons, in the place render.ts left for them (`.playground__controls`, top-start by default). */
export const withControls = (config: ResolvedPlaygroundConfig) => <T extends Parts>(component: T): T => {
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

  const buttons: HTMLElement[] = [];
  const destroys: (() => void)[] = [];
  for (const item of spec.items) {
    // The corner's other buttons' make: standard, the block's button size, shown while the pointer is over the block.
    const button = createIconButton({ icon: config.icons[item.icon] ?? '', ariaLabel: item.label, variant: 'standard', size: config.menuButtonSize, class: `${C.TOOL} ${C.CONTROL} ${C.REVEAL}` });
    buttons.push(button.element);
    if (item.kind === 'seed') {
      const shuffle = () => set({ [item.attribute ?? 'data-seed']: newSeed() });
      button.element.addEventListener('click', shuffle);
      destroys.push(() => { button.element.removeEventListener('click', shuffle); button.destroy(); });
      continue;
    }
    const options = item.options ?? [];
    button.element.setAttribute('aria-haspopup', 'menu');
    let menu: ReturnType<typeof createMenu> | null = null;
    // Made at the first press, not with the block: the page shows sooner. From then on the menu opens itself.
    const first = (event: MouseEvent) => {
      button.element.removeEventListener('click', first);
      // The code view's framework menu's make (withFrameworkMenu, the owner, 2026-12-19: "use the same menu as in the
      // components"): material's menu, dense, the current choice selected; its class gives back its own spacing.
      const made = createMenu({
        opener: button.element, class: C.MENU, position: 'bottom-start', dense: true, ariaLabel: item.label,
        items: options.map((option, index) => ({ id: String(index), text: option.label })),
      } as never);
      made.on('select', (selected: { itemId?: string; item?: { id?: string } }) => {
        const option = options[Number(selected?.itemId ?? selected?.item?.id)];
        if (option) set(changesOf(item, option));
      });
      // The current choice selected when the menu opens (another control may have changed the element), and the
      // buttons kept in view while the pointer is over the menu, outside the block (as the framework menu does).
      made.on('open', () => { made.setSelected(chosen(target(), item)); block.setAttribute('data-playground-menu', ''); });
      made.on('close', () => block.removeAttribute('data-playground-menu'));
      menu = made;
      // A click with no pointer (detail 0) is a key's: the menu opens with its focus on its first item.
      made.open(event, event.detail === 0 ? 'keyboard' : 'mouse');
    };
    button.element.addEventListener('click', first);
    destroys.push(() => { button.element.removeEventListener('click', first); menu?.destroy(); button.destroy(); });
  }
  place.replaceWith(...buttons);
  component.cleanups.push(() => { for (const destroy of destroys) destroy(); for (const button of buttons) button.remove(); });
  return component;
};
