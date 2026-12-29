// The button-group card: <m-button-group>.
import 'material/elements/css/button-group';
import { defineButtonGroup } from 'material/elements';
import { define as defineButton } from './button';
import { define as defineIconButton } from './icon-button';
import { glanceLists } from './glance';
import { joinCall } from '../../../data/scenes/join-call.js';
import { runScene } from './scene-app';

export const define = (visual?: Element): void | (() => void) => {
  defineButton(visual);
  defineIconButton();
  defineButtonGroup();
  return runScene(visual, 'data-call-app', joinCall) ?? glanceLists(visual);
};
