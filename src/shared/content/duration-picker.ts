import type { DurationPickerConfig } from 'material-addons/components/duration-picker';
import { bool, disabled, range, section, string, text, toggle, type ComponentDefinition } from './types';

const source = 'https://github.com/floor/material-addons/tree/main/src/components/duration-picker#duration-picker';
const max = 7200;

export const durationPickerComponent: ComponentDefinition<DurationPickerConfig> = {
  group: 'Add-ons', name: 'Duration picker', factory: 'createDurationPicker', variable: 'durationPicker',
  description: 'Edit elapsed hours, minutes and seconds. A complete duration is a whole number of seconds; zero is a valid value.',
  summary: 'Elapsed hours, minutes and seconds in one fieldset.',
  styles: [],
  controls: [
    ...section('Content', [text('label', 'Label', 'Rest interval'), text('name', 'Form name', 'restSeconds'), toggle('prefilled', 'Initial value', true), { ...range('seconds', 'Initial seconds (up to 2 hours)', '90'), max, step: 15, enabledWhen: 'prefilled' }]),
    ...section('Behavior', [toggle('required', 'Required'), disabled]),
  ],
  scenarios: [
    { id: 'rest-interval', name: 'Rest interval', description: 'Set a required 90-second rest between exercise sets.', options: { label: 'Rest interval', name: 'restSeconds', seconds: '90', required: true }, source },
    { id: 'lesson-length', name: 'Lesson length', description: 'Schedule a 45-minute lesson as an elapsed duration, independent of a time zone.', options: { label: 'Lesson length', name: 'lessonSeconds', seconds: '2700' }, source },
  ],
  config: state => ({
    label: string(state, 'label').trim() || 'Duration', name: string(state, 'name'),
    value: bool(state, 'prefilled') ? Math.min(max, Math.max(0, Math.floor(Number(string(state, 'seconds')) || 0))) : null,
    max, required: bool(state, 'required'), disabled: bool(state, 'disabled'),
  }),
};
