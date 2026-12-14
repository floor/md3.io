// The scroll fields card and overview figures: <m-scroll-field>.
import 'material/elements/css/scroll-field';
import { defineScrollField } from 'material/components/scroll-field/element';

export const define = (visual?: Element): void => {
  defineScrollField();
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  if (visual?.querySelector('m-divider')) void import('./divider').then(scene => scene.define());
  if (visual?.querySelector('m-chips')) void import('./chips').then(scene => scene.define());
  if (visual?.querySelector('m-icon-button')) void import('./icon-button').then(scene => scene.define());
  if (visual?.querySelector('m-button')) void import('./button').then(scene => scene.define());

  // Wire the keyboard-input toggle icon button next to its paired scroll field.
  for (const pair of visual?.querySelectorAll('[data-scroll-toggle-pair]') ?? []) {
    const button = pair.querySelector('[data-scroll-mode-toggle]') as HTMLElement | null;
    const field = pair.querySelector('m-scroll-field') as (HTMLElement & { mode?: string }) | null;
    if (!button || !field || button.dataset.wired) continue;
    button.dataset.wired = 'true';
    button.addEventListener('click', () => {
      const next = field.getAttribute('mode') === 'input' ? 'scroll' : 'input';
      field.setAttribute('mode', next);
    });
  }
};
