// The select card: <m-select>.
import { define as defineButtonCard } from './button';
import 'material/elements/css/select';
import { defineSelect, defineTextFieldGroup } from 'material/elements';
import { runSelectApp } from './select-app';

export const define = (visual?: Element): void | (() => void) => {
  defineButtonCard();
  defineSelect();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  const app = visual?.querySelector<HTMLElement>('[data-select-app]');
  if (!app) return;
  defineTextFieldGroup();
  return runSelectApp(app);
};
