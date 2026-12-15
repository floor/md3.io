import { createScrim } from 'material-addons/components/scrim';

export const define = (visual: Element): (() => void) => {
  const host = document.createElement('div');
  host.style.position = 'relative';
  host.style.padding = '16px';
  host.style.borderRadius = '12px';
  host.style.overflow = 'hidden';
  host.style.width = '100%';
  host.textContent = 'Workshop preview';
  const scrim = createScrim({ visible: true });
  host.append(scrim);
  visual.replaceChildren(host);
  return () => host.remove();
};
