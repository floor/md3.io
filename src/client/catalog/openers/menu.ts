import 'material/elements/css/button';
import 'material/elements/css/menu';
import { defineButton, defineMenu } from 'material/elements';

export function define(host: HTMLElement): void {
  defineButton();
  defineMenu();
  const trigger = host.querySelector('m-button');
  const menu = host.querySelector('m-menu');
  // Link each figure's own trigger, so figures can share a page without sharing an anchor ID.
  if (trigger && menu) menu.anchor = trigger;
}
