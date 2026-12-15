import { createAvatarGroup } from 'material-addons/components/avatar-group';

export function define(visual: Element): void | (() => void) {
  const host = visual.querySelector('[data-addon-example]');
  if (!host) return;
  const group = createAvatarGroup({
    label: 'Collaborators',
    items: [{ name: 'Ada Lovelace' }, { name: 'Grace Hopper' }, { name: 'Katherine Johnson' }, { name: 'Mary Jackson' }],
    maxVisible: 3,
  });
  host.append(group.element);
  return () => group.destroy();
}
