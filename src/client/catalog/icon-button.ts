// The icon-button card: <m-icon-button>.
import 'material/elements/css/icon-button';
import { defineIconButton } from 'material/elements';

export const define = (visual?: Element): void | (() => void) => {
  defineIconButton();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  const element = visual?.querySelector<HTMLElement>('.property-app--listen');
  if (!element) return;
  void import('./scaffold').then(scene => scene.define());
  void import('./app-bar').then(scene => scene.define());
  let stop: (() => void) | undefined, gone = false;
  void Promise.all([import('./slider'), import('./player')]).then(([slider, { player }]) => {
    slider.define();
    if (!gone) stop = player(element);
  });
  return () => { gone = true; stop?.(); };
};
