import type { AvatarGroupConfig } from 'material-addons/components/avatar-group';
import { choose, range, section, string, text, type ComponentDefinition } from './types';

const source = 'https://github.com/floor/material-addons/blob/main/src/components/avatar-group/README.md#avatar-group';
const collaborators = ['Ada Lovelace', 'Grace Hopper', 'Katherine Johnson', 'Mary Jackson', 'Dorothy Vaughan'];
const crew = ['Nora Chen', 'Sam Ortiz', 'Jo Singh'];
export const avatarGroupComponent: ComponentDefinition<AvatarGroupConfig> = {
  group: 'Add-ons',
  name: 'Avatar group',
  factory: 'createAvatarGroup',
  variable: 'avatarGroup',
  description: 'Show a group of people and count anyone beyond the visible limit.',
  summary: 'Show collaborators or attendees in a compact group.',
  styles: [],
  controls: [
    ...section('Content', [
      text('label', 'Accessible label', 'Document collaborators'),
      { ...choose('people', 'People', ['collaborators', 'crew'], 'collaborators'), labels: { collaborators: 'Collaborators', crew: 'Event crew' } },
    ]),
    ...section('Appearance', [{ ...range('maxVisible', 'Visible avatars', '3'), max: 5 }]),
  ],
  scenarios: [
    { id: 'document-collaborators', name: 'Document collaborators', description: 'Show three of five people editing a shared document.', options: {}, source },
    { id: 'event-crew', name: 'Event crew', description: 'Show everyone scheduled to set up a small event.', options: { people: 'crew', label: 'Event crew', maxVisible: '3' }, source },
  ],
  config: state => ({
    label: string(state, 'label').trim() || 'People',
    items: (state.people === 'crew' ? crew : collaborators).map(name => ({ name })),
    maxVisible: Number(state.maxVisible ?? 3),
  }),
};
