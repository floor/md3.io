// The toolbar card: <md3-catalog-toolbar>, the toolbar factory in a surface (surface.ts).
// <m-toolbar> gives each item host a tabindex for its arrow-key navigation, and a card
// is a link, which must not hold one; in the surface's shadow root they stay out of it.
// A vibrant floating toolbar of a message's actions, its overflow menu, and a paired FAB.
import 'material/elements/css/toolbar';
import 'material/elements/css/fab';
import 'material/elements/css/menu';
import createToolbar from 'material/components/toolbar';
import createFab from 'material/components/fab';
import createMenu from 'material/components/menu';
import { registerStyles } from 'material/elements';
import { symbols } from '../../shared/icons';
import { surface } from './surface';

const items = [
  { icon: symbols.archive, ariaLabel: 'Archive' },
  { icon: symbols.delete, ariaLabel: 'Delete' },
  { icon: symbols.markEmailUnread, ariaLabel: 'Mark as unread' },
  { icon: symbols.snooze, ariaLabel: 'Snooze' },
];
/** The Overview's property sections: `md3-catalog-toolbar-<property>-<value>` (component-properties.ts). */
const TOOLBAR_PROPERTIES: Record<string, Record<string, unknown>> = {
  'variant-docked': { variant: 'docked' }, 'variant-floating': { variant: 'floating' },
  'color-standard': { variant: 'floating', color: 'standard' }, 'color-vibrant': { variant: 'floating', color: 'vibrant' },
  'orientation-horizontal': { variant: 'floating', orientation: 'horizontal' }, 'orientation-vertical': { variant: 'floating', orientation: 'vertical' },
};
// The overflow menu above its button (placed in the card: its own placement reads the window's pixels).
registerStyles({ 'catalog-toolbar': '.catalog-toolbar__menu{top:auto!important;left:auto!important;bottom:var(--catalog-menu-bottom)!important;right:var(--catalog-menu-right)!important}' });
const card = (): void => surface('md3-catalog-toolbar', ['button', 'icon-button', 'toolbar', 'fab', 'menu', 'catalog-toolbar'], () => createToolbar({
  variant: 'floating',
  color: 'vibrant',
  ariaLabel: 'Message actions',
  items: [
    { icon: symbols.archive, ariaLabel: 'Archive' },
    { icon: symbols.delete, ariaLabel: 'Delete' },
    { icon: symbols.markEmailUnread, ariaLabel: 'Mark as unread' },
    { icon: symbols.snooze, ariaLabel: 'Snooze' },
  ],
  // The overflow menu opens inside the card's phone, above its button, as on a phone's screen (the owner,
  // 2026-11-28): not in the top layer, where it would spill over the page. It stays in this shadow root with its
  // styles; the card's transform keeps its fixed position within the card.
  overflow: opener => {
    const menu = createMenu({ opener, position: 'top-end', items: [{ id: 'move', text: 'Move to' }, { id: 'label', text: 'Add label' }, { id: 'mute', text: 'Mute' }] });
    opener.after(menu.element);
    // Above its button, its end edge on the button's: placed here, as the card is scaled and material's own
    // placement reads the window's pixels, not the card's.
    const place = () => {
      const parent = menu.element.offsetParent as HTMLElement | null;
      if (!parent) return;
      const box = parent.getBoundingClientRect(), button = opener.getBoundingClientRect();
      const scale = box.width / parent.offsetWidth || 1;
      menu.element.style.setProperty('--catalog-menu-bottom', `${(box.bottom - button.top) / scale + 8}px`);
      menu.element.style.setProperty('--catalog-menu-right', `${(box.right - button.right) / scale}px`);
      menu.element.classList.add('catalog-toolbar__menu');
    };
    menu.on?.('open', () => requestAnimationFrame(place));
    return menu;
  },
  fab: createFab({ icon: symbols.reply, ariaLabel: 'Reply', variant: 'tertiary-container' }),
}));

export const define = (): void => {
  card();
  for (const [suffix, config] of Object.entries(TOOLBAR_PROPERTIES)) surface(`md3-catalog-toolbar-${suffix}`, ['button', 'icon-button', 'toolbar'], () =>
    createToolbar({ ariaLabel: 'Message actions', items, ...config } as never));
};
