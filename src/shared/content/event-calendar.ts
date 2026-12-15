import type { EventCalendarConfig, EventCalendarEvent, EventCalendarView } from 'material-addons/components/event-calendar';
import { choose, pick, section, string, text, type ComponentDefinition } from './types';

const source = 'https://github.com/floor/material-addons/blob/main/src/components/event-calendar/README.md#event-calendar';
const schedules = ['workshop', 'release'] as const;
const views: readonly EventCalendarView[] = ['month', 'agenda'];
const timeZones = ['UTC', 'America/New_York', 'Europe/Lisbon'] as const;
const weekStarts = ['0', '1'] as const;
const agendaLengths = ['7', '14', '30'] as const;

export const eventCalendarSets: Record<typeof schedules[number], readonly EventCalendarEvent[]> = {
  workshop: [
    { id: 'desk', title: 'Registration desk', allDay: true, start: '2026-12-14', end: '2026-12-18' },
    { id: 'keynote', title: 'Opening keynote', start: '2026-12-15T09:00:00Z', end: '2026-12-15T10:00:00Z', description: 'Main hall' },
    { id: 'lab', title: 'Hands-on lab', start: '2026-12-15T09:30:00Z', end: '2026-12-15T11:00:00Z', description: 'Room B' },
    { id: 'handoff', title: 'Release handoff', start: '2026-12-15T23:30:00Z', end: '2026-12-16T00:30:00Z', description: 'Crosses midnight UTC' },
    { id: 'showcase', title: 'Community showcase', start: '2026-12-16T14:00:00Z', end: '2026-12-16T16:00:00Z' },
    { id: 'planning', title: 'January planning', start: '2027-01-05T10:00:00Z', end: '2027-01-05T11:00:00Z' },
  ],
  release: [
    { id: 'freeze', title: 'Release freeze', allDay: true, start: '2026-11-01', end: '2026-11-03' },
    { id: 'edt-cut', title: 'Pre-DST cutover (EDT)', start: '2026-11-01T05:30:00Z', end: '2026-11-01T06:00:00Z', description: '01:30 EDT' },
    { id: 'est-verify', title: 'Post-DST verification (EST)', start: '2026-11-01T06:30:00Z', end: '2026-11-01T07:00:00Z', description: '01:30 EST' },
    { id: 'notes', title: 'Publish release notes', start: '2026-11-02T15:00:00Z', end: '2026-11-02T16:00:00Z' },
  ],
};

export const eventCalendarComponent: ComponentDefinition<EventCalendarConfig> = {
  group: 'Add-ons',
  name: 'Event calendar',
  factory: 'createEventCalendar',
  variable: 'calendar',
  description: 'Display keyed timed and all-day events in a controlled month grid or chronological agenda.',
  summary: 'Controlled month grid and agenda calendar for timed and all-day events.',
  styles: ['button', 'icon-button'],
  previewLayout: 'fill',
  controls: [
    ...section('Content', [
      choose('schedule', 'Schedule', schedules, 'workshop', 'select'),
      text('date', 'Anchor date', '2026-12-15'),
    ]),
    ...section('Appearance', [
      choose('view', 'View', views, 'month'),
      choose('timeZone', 'Time zone', timeZones, 'UTC', 'select'),
      choose('firstDayOfWeek', 'Week starts', weekStarts, '0'),
      choose('agendaDays', 'Agenda days', agendaLengths, '7'),
    ]),
  ],
  scenarios: [
    {
      id: 'community-workshop',
      name: 'Community workshop',
      description: 'Month grid in UTC with overlapping sessions, an all-day desk range, and a midnight handoff.',
      options: { schedule: 'workshop', view: 'month', date: '2026-12-15', timeZone: 'UTC', firstDayOfWeek: '0', agendaDays: '7' },
      source,
    },
    {
      id: 'release-agenda',
      name: 'Release agenda (DST)',
      description: 'Chronological agenda in America/New_York showing the repeated 01:30 hour on 1 November 2026.',
      options: { schedule: 'release', view: 'agenda', date: '2026-11-01', timeZone: 'America/New_York', firstDayOfWeek: '1', agendaDays: '14' },
      source,
    },
  ],
  config: (state): EventCalendarConfig => {
    const schedule = pick(state, 'schedule', schedules, 'workshop');
    const rawDate = string(state, 'date').trim();
    const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : (schedule === 'release' ? '2026-11-01' : '2026-12-15');
    return {
      data: { events: [...eventCalendarSets[schedule]] },
      options: {
        view: pick(state, 'view', views, 'month'),
        date,
        timeZone: pick(state, 'timeZone', timeZones, 'UTC'),
        locale: 'en-US',
        firstDayOfWeek: Number(pick(state, 'firstDayOfWeek', weekStarts, '0')),
        agendaDays: Number(pick(state, 'agendaDays', agendaLengths, '7')),
        ariaLabel: schedule === 'release' ? 'Release agenda' : 'Community workshop schedule',
      },
    };
  },
};
