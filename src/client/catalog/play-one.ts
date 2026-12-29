// The play buttons of a list: one plays at a time, and shows what stops it (data/scenes/play-one.js).
import { symbols } from '../../shared/icons';

export const playOne = (visual?: Element): void | (() => void) => {
  const app = visual?.querySelector('[data-places], [data-queue-app]');
  if (!app) return;
  let playing: Element | undefined;
  const set = (button: Element, on: boolean) => {
    button.setAttribute('icon', on ? symbols.pauseCircle : symbols.playCircle);
    button.setAttribute('aria-label', `${on ? 'Pause' : 'Play'} ${button.getAttribute('data-play')}`);
  };
  // The list takes the buttons into its own root: the press is found on its path.
  const press = (event: Event) => {
    const button = event.composedPath().find((target): target is Element => target instanceof Element && target.hasAttribute('data-play'));
    if (!button) return;
    if (playing) set(playing, false);
    playing = playing === button ? undefined : button;
    if (playing) set(playing, true);
  };
  app.addEventListener('click', press);
  return () => app.removeEventListener('click', press);
};
