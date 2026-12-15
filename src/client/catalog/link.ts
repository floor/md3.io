import { createLink } from 'material-addons/components/link';

export const define = (visual: Element): (() => void) => {
  const link = createLink({ label: 'View return policy', href: '#return-policy' });
  link.addEventListener('click', event => event.preventDefault());
  visual.replaceChildren(link);
  return () => link.remove();
};
