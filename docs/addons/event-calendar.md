---
created: 2026-12-15
updated: 2026-12-15
status: published
---

# Event calendar

Event calendar renders a read-only month grid or chronological agenda from keyed timed and all-day events. It is controlled: navigation and view controls emit `rangechange` proposals that the caller commits via `update` or `setOptions`.

## Install

```install
material-addons material
```

## Create an event calendar

```js
import 'material/styles/base';
import 'material-addons/styles';
import { createEventCalendar } from 'material-addons/components/event-calendar';

const calendar = createEventCalendar({
  data: {
    events: [
      { id: 'desk', title: 'Registration desk', allDay: true, start: '2026-12-14', end: '2026-12-18' },
      { id: 'keynote', title: 'Opening keynote', start: '2026-12-15T09:00:00Z', end: '2026-12-15T10:00:00Z' },
    ],
  },
  options: { view: 'month', date: '2026-12-15', timeZone: 'UTC', locale: 'en-US', agendaDays: 7 },
});

calendar.on('rangechange', request => calendar.setOptions({ view: request.view, date: request.date }));
document.body.append(calendar.element);
```

## Configuration

- `data.events` accepts timed events (inclusive `start`, exclusive `end` with explicit offset or `Date`/ms) and all-day events (`allDay: true`, `YYYY-MM-DD` keys).
- `options` sets `view` (`"month"` or `"agenda"`), `date`, `timeZone` (IANA zone, defaults to `"UTC"`), `locale`, `firstDayOfWeek` (`0`–`6`), `agendaDays`, and `ariaLabel`.
- Listen for `rangechange` to commit navigation proposals and `eventactivate` when a user activates an event.

## Web Component

```html
<script type="module">
  import 'material/styles/base';
  import 'material-addons/elements/css/event-calendar';
  import { defineEventCalendar } from 'material-addons/elements/event-calendar';
  defineEventCalendar();
</script>
<m-event-calendar view="month" date="2026-12-15" time-zone="UTC"></m-event-calendar>
```
