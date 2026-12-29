export const parts = { screen: 'm-scaffold', updates: '[data-updates]', bell: '[data-opens-updates]', badge: 'm-badge', back: '[data-updates-back]' };

// The bell opens the updates and loses its badge: they are seen.
export function openUpdates({ screen, updates, bell, badge, back }) {
  const show = (shown) => {
    updates.hidden = !shown;
    screen.element.inert = shown;
    (shown ? back : bell).element.focus();
  };
  bell.on('click', () => {
    badge.element.remove();
    show(true);
  });
  back.on('click', () => show(false));
}
