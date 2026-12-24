// A `tree` code block's framework menu (content.ts, renderTree): the playgrounds' menu (features.ts,
// withFrameworkMenu), an icon button with the shown framework's logo and a menu of the others. It sets the site's
// one framework choice, which the block's panels, the examples and the playgrounds all follow (:root[data-framework]).
import createIconButton from 'material/components/icon-button';
import createMenu from 'material/components/menu';
import { rootFramework } from '../playground/adapters';

export function mountCodeFrameworks(content: ParentNode): () => void {
  const framework = rootFramework('md3-example-framework');
  const undo: (() => void)[] = [];
  for (const block of content.querySelectorAll<HTMLElement>('[data-doc-code]')) {
    const placeholder = block.querySelector<HTMLButtonElement>(':scope > .doc-code__framework');
    if (!placeholder) continue;
    const logos = new Map([...block.querySelectorAll<HTMLElement>(':scope > .doc-code__frameworks > [data-framework]')]
      .map(logo => [logo.dataset.framework!, { label: logo.dataset.label!, svg: logo.innerHTML }]));
    const current = () => (logos.has(framework.get()) ? framework.get() : 'vanilla');
    const button = createIconButton({ icon: logos.get(current())?.svg ?? '', ariaLabel: 'Framework', variant: 'standard', size: 'xs', class: placeholder.className });
    button.element.setAttribute('aria-haspopup', 'menu');
    placeholder.replaceWith(button.element);
    const menu = createMenu({ opener: button.element, class: 'playground__framework-menu', items: [...logos].map(([id, { label, svg }]) => ({ id, text: label, icon: svg })), position: 'bottom-start', dense: true } as never);
    const show = () => {
      const id = current();
      button.icon.setIcon(logos.get(id)?.svg ?? '');
      button.element.setAttribute('aria-label', `Framework: ${logos.get(id)?.label ?? id}`);
      menu.setSelected?.(id);
    };
    menu.on?.('select', (event: { itemId?: string; item?: { id?: string } }) => {
      const id = event?.itemId ?? event?.item?.id;
      if (id) framework.set(id);
    });
    show();
    undo.push(framework.subscribe(show), () => { menu.destroy(); button.destroy(); });
  }
  return () => { for (const each of undo) each(); };
}
