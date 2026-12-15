import { createEventCalendar } from 'material-addons/components/event-calendar';
import { eventCalendarSets } from '../../shared/content/event-calendar';

export const define = (visual: Element): (() => void) => {
  const control = createEventCalendar({
    data: { events: [...eventCalendarSets.workshop] },
    options: { view: 'agenda', date: '2026-12-15', timeZone: 'UTC', locale: 'en-US', agendaDays: 3, ariaLabel: 'Community workshop schedule' },
  });
  visual.replaceChildren(control.element);
  return () => control.destroy();
};
