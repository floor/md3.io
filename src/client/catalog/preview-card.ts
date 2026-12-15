import { createPreviewCard } from 'material-addons/components/preview-card';

export function define(visual: Element): void | (() => void) {
  const trigger = visual.querySelector<HTMLAnchorElement>('a');
  if (!trigger) return;
  const preview = createPreviewCard({ trigger, title: 'Install material', description: 'Install the package and import its styles.' });
  return () => preview.destroy();
}
