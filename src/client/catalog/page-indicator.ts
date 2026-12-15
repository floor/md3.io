import { createPageIndicator } from 'material-addons/components/page-indicator';

export function define(visual: Element): void | (() => void) {
  const host = visual.querySelector('[data-addon-example]');
  if (!host) return;
  const { element } = createPageIndicator({ label: 'Gallery position', current: 2, total: 5 });
  host.append(element);
  return () => element.remove();
}
