// The chips card: <m-chips>.
import { define as defineButtonCard } from './button';
import 'material/elements/css/chips';
import { defineChips } from 'material/elements';
import { runChipApp } from './chip-app';

export const define = (visual?: Element): void | (() => void) => {
  defineButtonCard();
  defineChips();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  const app = visual?.querySelector<HTMLElement>('[data-eats-app]');
  if (!app) return;
  void import('./scaffold').then(scene => scene.define());
  return runChipApp(app);
};
