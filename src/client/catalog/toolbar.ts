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
import { defineToolbar, registerStyles } from 'material/elements';
import { define as defineIconButtonCard } from './icon-button';
import { symbols } from '../../shared/icons';
import { surface } from './surface';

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
    // Its container is the bar: the menu leaves the page when it closes, and each opening puts it back there,
    // not in the document's body (which the second opening did, outside the card's scale and styles).
    const menu = createMenu({ opener, container: opener.parentElement, position: 'top-end', items: [{ id: 'move', text: 'Move to' }, { id: 'label', text: 'Add label' }, { id: 'mute', text: 'Mute' }] });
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

export const define = (visual?: Element): void => {
  card();
  // The Overview's playgrounds: the element itself, its buttons and its FAB.
  defineIconButtonCard();
  defineToolbar();
  if (visual?.querySelector('m-fab')) void import('./fab').then(scene => scene.define());
  // A figure's scene may hold one.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
};
