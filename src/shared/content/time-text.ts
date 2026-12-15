import type { TimeTextConfig } from 'material-addons/components/time-text';
import { choose, pick, section, type ComponentDefinition } from './types';

const locales = ['en-GB', 'en-US', 'fr-FR', 'ja-JP'] as const;
const zones = ['UTC', 'Europe/Lisbon', 'America/New_York', 'Asia/Tokyo'] as const;
const cycles = ['h11', 'h12', 'h23', 'h24'] as const;
const source = 'https://github.com/floor/material-addons/tree/main/src/components/time-text#time-text';

export const timeTextComponent: ComponentDefinition<TimeTextConfig> = {
  group: 'Add-ons', name: 'Time text', factory: 'createTimeText', variable: 'timeText',
  description: 'Show the current time in a locale and time zone. The inline clock updates at each minute boundary.',
  summary: 'A live clock for a locale and time zone.',
  styles: [],
  controls: [
    ...section('Content', [choose('locale', 'Locale', locales, 'en-GB', 'select'), choose('timeZone', 'Time zone', zones, 'UTC', 'select')]),
    ...section('Appearance', [choose('hourCycle', 'Hour cycle', cycles, 'h23', 'select')]),
  ],
  scenarios: [
    { id: 'lisbon-office', name: 'Lisbon office', description: 'A shared workspace shows the current time for colleagues in Lisbon.', options: { locale: 'en-GB', timeZone: 'Europe/Lisbon', hourCycle: 'h23' }, source },
    { id: 'new-york-support', name: 'New York support', description: 'A support page shows the current New York time with AM or PM.', options: { locale: 'en-US', timeZone: 'America/New_York', hourCycle: 'h12' }, source },
  ],
  config: state => ({ options: {
    locale: pick(state, 'locale', locales, 'en-GB'),
    timeZone: pick(state, 'timeZone', zones, 'UTC'),
    hourCycle: pick(state, 'hourCycle', cycles, 'h23'),
  } }),
};
