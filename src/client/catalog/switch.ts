// The switch card: <m-switch>.
import 'material/elements/css/switch';
import { defineSwitch } from 'material/elements';
import { switchSettings } from '../../../data/scenes/switch-settings.js';
import { runScene } from './scene-app';

/** The app's Dark theme is its stage's own mode, whichever of the two is pressed. */
const darkTheme = (visual: Element): void | (() => void) => {
  const dark = visual.querySelectorAll<HTMLElement & { checked: boolean }>('[data-switch-app] m-switch')[3], block = visual.closest<HTMLElement>('.playground');
  if (!dark || !block) return;
  const root = document.documentElement, isDark = () => (block.dataset.themeMode ?? root.dataset.themeMode) === 'dark';
  const follow = () => { dark.checked = isDark(); };
  const onChange = () => {
    // The page around the example keeps its own.
    root.classList.remove('dark-theme');
    if (dark.checked !== isDark()) block.querySelector<HTMLElement>('m-icon-button[aria-label^="Show this block in"], button[aria-label^="Show this block in"]')?.click();
  };
  const seen = new MutationObserver(follow);
  for (const one of [block, root]) seen.observe(one, { attributes: true, attributeFilter: ['data-theme-mode'] });
  const app = dark.closest('[data-switch-app]')!;
  app.addEventListener('change', onChange);
  follow();
  return () => { seen.disconnect(); app.removeEventListener('change', onChange); };
};

export const define = (visual?: Element): void | (() => void) => {
  defineSwitch();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  const undo = [runScene(visual, 'data-switch-app', switchSettings), visual && darkTheme(visual)];
  return () => { for (const stop of undo) stop?.(); };
};
