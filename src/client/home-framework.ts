// The home hero's framework button (server.ts, homeInstall): material's standard icon button with the chosen
// framework's logo, which opens material's dense menu of the frameworks, logo and name, as the playgrounds' code
// view does (components/playground/features.ts). The choice is :root[data-framework], which the head script sets
// before paint (base.eta): the CSS shows that framework's button and import, and the choice is the site's.
import 'material/elements/css/icon-button';
import { defineIconButton } from 'material/elements';
import createMenu from 'material/components/menu';
import { FRAMEWORKS } from '../shared/frameworks';
import { registerPage } from './page-lifecycle';

registerPage('home-framework', (content, life) => {
  defineIconButton();
  const root = document.documentElement;
  const current = () => root.dataset.framework ?? 'vanilla';
  for (const holder of content.querySelectorAll<HTMLElement>('.hero__framework[data-for-framework]')) {
    const button = holder.querySelector<HTMLElement>('m-icon-button');
    if (!button) continue;
    const logos = new Map([...content.querySelectorAll<HTMLElement>('.hero__framework[data-for-framework]')]
      .map(other => [other.dataset.forFramework!, other.querySelector('m-icon-button')?.getAttribute('icon') ?? '']));
    const menu = createMenu({
      opener: button, class: 'hero__framework-menu', position: 'bottom-start', dense: true,
      items: FRAMEWORKS.map(({ id, label }) => ({ id, text: label, icon: logos.get(id) ?? '' })),
    } as never) as { on?(event: string, handler: (event: { itemId?: string; item?: { id?: string } }) => void): void; setSelected?(id: string): void; destroy(): void };
    menu.setSelected?.(current());
    menu.on?.('select', event => {
      const id = event?.itemId ?? event?.item?.id;
      if (!id || id === current()) return;
      root.dataset.framework = id;
      try { localStorage.setItem('md3-example-framework', id); } catch { /* Storage may be unavailable. */ }
      // The button shown now is the chosen framework's: focus follows it.
      requestAnimationFrame(() => content.querySelector<HTMLElement>(`.hero__framework[data-for-framework="${id}"] m-icon-button`)?.focus());
    });
    menu.on?.('open', () => menu.setSelected?.(current()));
    life.add(() => menu.destroy());
  }
});
