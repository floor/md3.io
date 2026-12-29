// The text-field card: <m-text-field> and <m-text-field-group>.
import { define as defineButtonCard } from './button';
import 'material/elements/css/text-field';
import { defineTextField, defineTextFieldGroup } from 'material/elements';
import { runTextApp } from './text-app';

export const define = (visual?: Element): void | (() => void) => {
  defineButtonCard();
  defineTextField();
  defineTextFieldGroup();
  const app = visual?.querySelector<HTMLElement>('[data-text-app]');
  if (app) return runTextApp(app);
  // A figure's scene may hold one, or be an app's screen.
  if (visual?.querySelector('m-scaffold')) void import('./scaffold').then(scene => scene.define());
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
};
