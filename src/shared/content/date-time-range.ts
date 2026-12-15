import type { DateTimeRangeConfig, DateTimeRangeValue } from 'material-addons/components/date-time-range';
import { bool, disabled, section, string, text, toggle, type ComponentDefinition } from './types';

const source = 'https://github.com/floor/material-addons/blob/main/src/components/date-time-range/README.md#date-time-range';

const isCivilDateTime = (part: string): boolean => {
  const match = /^((?!0000)\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d$/.exec(part);
  if (!match) return false;
  const parsed = new Date(`${match[1]}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === match[1];
};

/** The factory accepts a complete civil range (start <= end) or null. */
function initialRange(raw: string): DateTimeRangeValue {
  const parts = raw.trim().split('/');
  if (parts.length !== 2) return null;
  const [start, end] = parts as [string, string];
  if (!isCivilDateTime(start) || !isCivilDateTime(end) || end < start) return null;
  return `${start}/${end}`;
}

export const dateTimeRangeComponent: ComponentDefinition<DateTimeRangeConfig> = {
  group: 'Add-ons',
  name: 'Date-time range',
  factory: 'createDateTimeRange',
  variable: 'dateTimeRange',
  description: 'Select a local start and end date and time with a Material range calendar and time dialogs.',
  summary: 'A local start and end date-time range, with calendar and clock dialogs.',
  styles: ['datepicker', 'timepicker', 'button', 'icon-button'],
  previewLayout: 'fill',
  controls: [
    ...section('Content', [
      text('label', 'Label', 'Workshop window'),
      text('name', 'Form name', 'workshopWindow'),
      text('value', 'Initial range', '2026-03-08T02:30/2026-03-08T04:00'),
    ]),
    ...section('Behavior', [
      toggle('required', 'Required', true),
      disabled,
    ]),
  ],
  scenarios: [
    {
      id: 'workshop-window',
      name: 'Workshop window',
      description: 'A required workshop range across a daylight-saving hour on 8 March 2026.',
      options: { label: 'Workshop window', name: 'workshopWindow', value: '2026-03-08T02:30/2026-03-08T04:00', required: true },
      source,
    },
    {
      id: 'maintenance-window',
      name: 'Maintenance window',
      description: 'An optional maintenance range starting empty so callers can submit empty or complete.',
      options: { label: 'Maintenance window', name: 'maintenanceWindow', value: '', required: false },
      source,
    },
  ],
  config: (state): DateTimeRangeConfig => ({
    label: string(state, 'label').trim() || 'Workshop window',
    ...(string(state, 'name').trim() ? { name: string(state, 'name').trim() } : {}),
    value: initialRange(string(state, 'value')),
    required: bool(state, 'required'),
    disabled: bool(state, 'disabled'),
  }),
};
