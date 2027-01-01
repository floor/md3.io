// A component's options in the builder's panel: the Playground's own rows (src/server/playground-panel.ts), one component's
// at a time, from the template the page has for it.
import type { ComponentState } from '../../../shared/content/types';

type Field = HTMLElement & { value?: unknown; checked?: boolean };
const keyOf = (field: Element) => field.getAttribute('data-group-for') ?? field.getAttribute('name') ?? '';
const FIELDS = 'm-select[name], m-text-field[name], m-switch[name], m-button-group[data-group-for]';

export function optionRows(body: HTMLElement, templateOf: (part: string) => HTMLTemplateElement, changed: (key: string, value: string | boolean, typing: boolean) => void, signal: AbortSignal) {
  /** Which rows show and which can be used follows the other options. */
  const follow = (state: ComponentState, root: ParentNode = body) => {
    for (const field of root.querySelectorAll<HTMLElement>('[data-enabled-when]')) field.toggleAttribute('disabled', state[field.dataset.enabledWhen!] !== true);
    for (const row of root.querySelectorAll<HTMLElement>('[data-replaced]')) row.hidden = state[row.dataset.replaced!] !== true;
  };
  const report = (event: Event) => {
    const field = (event.target as Element).closest?.<Field>(FIELDS);
    if (!field || !body.contains(field)) return;
    const text = field.localName === 'm-text-field';
    // A text is taken as it is typed; the others once chosen.
    if (text !== (event.type === 'input')) return;
    const value = field.localName === 'm-switch' ? !!field.checked : Array.isArray(field.value) ? field.value[0] : field.value;
    if (typeof value === 'string' || typeof value === 'boolean') changed(keyOf(field), value, text);
  };
  body.addEventListener('input', report, { signal });
  body.addEventListener('change', report, { signal });
  return {
    of(part: string, state: ComponentState): Element {
      const rows = document.createElement('div');
      rows.className = 'playground__builder-options';
      const content = templateOf(part).content.cloneNode(true) as DocumentFragment;
      for (const field of content.querySelectorAll<Field>(FIELDS)) {
        const value = state[keyOf(field)];
        if (field.localName === 'm-switch') field.toggleAttribute('checked', value === true);
        else if (value !== undefined) field.setAttribute('value', String(value));
      }
      // The form's copies of the groups' values: there is no form here.
      for (const input of content.querySelectorAll('input[type="hidden"]')) input.remove();
      follow(state, content);
      rows.append(content);
      return rows;
    },
    follow,
  };
}
