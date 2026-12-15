import type { DateTimePickerConfig } from 'material-addons/components/date-time-picker';
import { bool, choose, date, disabled, pick, section, string, text, toggle, type ComponentDefinition } from './types';

const source = 'https://github.com/floor/material-addons/tree/main/src/components/date-time-picker#date-time-picker';
const formats = ['12h', '24h'] as const;

/** The factory accepts a complete civil date/time or null, never a partial initial value. */
function initialValue(date: string, time: string): string | null {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? `${date}T${time}` : null;
}

export const dateTimePickerComponent: ComponentDefinition<DateTimePickerConfig> = {
  group: 'Add-ons', name: 'Date-time picker', factory: 'createDateTimePicker', variable: 'dateTimePicker',
  description: 'Choose a local calendar date and time with editable date entry and Material picker dialogs. The value preserves wall time without a time zone.',
  summary: 'A local date and time, with calendar and clock dialogs.',
  styles: ['datepicker', 'timepicker', 'button', 'icon-button'],
  controls: [
    ...section('Content', [text('label', 'Label', 'Appointment'), text('name', 'Form name', 'appointment'), date('date', 'Initial date', ''), { ...text('time', 'Initial time', ''), kind: 'time' }]),
    ...section('Appearance', [choose('format', 'Clock format', formats, '24h')]),
    ...section('Behavior', [toggle('required', 'Required'), disabled]),
  ],
  scenarios: [
    { id: 'consultation', name: 'Consultation', description: 'An appointment on 14 April 2027 at 14:30, with both date and time required.', options: { label: 'Consultation', name: 'consultation', date: '2027-04-14', time: '14:30', required: true }, source },
    { id: 'reminder', name: 'Reminder', description: 'An optional reminder on 15 April 2027 at 9:00 AM, displayed with a 12-hour clock.', options: { label: 'Remind me', name: 'reminder', date: '2027-04-15', time: '09:00', format: '12h' }, source },
  ],
  config: state => ({
    label: string(state, 'label').trim() || 'Appointment', name: string(state, 'name'),
    value: initialValue(string(state, 'date'), string(state, 'time')),
    format: pick(state, 'format', formats, '24h'), required: bool(state, 'required'), disabled: bool(state, 'disabled'),
  }),
};
