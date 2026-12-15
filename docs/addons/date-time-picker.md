---
created: 2026-12-15
updated: 2026-12-15
status: published
---

# Date-time picker

Choose a local calendar date and time. An editable date field opens a Material Date picker;
the time opens a Material Time picker. This page follows [material-addons main](https://github.com/floor/material-addons/tree/main/src/components/date-time-picker#date-time-picker).

## Create a picker

```js
import 'material/styles';
import 'material-addons/styles';
import { createDateTimePicker } from 'material-addons/components/date-time-picker';

const appointment = createDateTimePicker({
  label: 'Appointment',
  name: 'appointment',
  required: true,
  format: '24h',
});
document.body.append(appointment.element);
// When the view is removed: appointment.destroy();
```

This add-on is factory-only. Use the same factory inside any framework's mount and cleanup hooks.
It makes no standalone Material Design 3 component conformance claim.

## Value and display

`getValue()` returns a complete local value, `YYYY-MM-DDTHH:mm`, or `null`. Gregorian
years 0001 through 9999 are supported. The value has no time zone: it preserves local wall
time, including daylight-saving gaps and repeated clock hours. The application owns any
conversion to a timestamp.

`format` accepts `12h` or `24h`. It changes the displayed time and dialog, while the value
keeps its 24-hour format. `setValue(value)` accepts a complete local value or `null`;
malformed values throw a `RangeError`. The playground's initial date and time apply together;
until both are valid it starts empty.

## Editing and forms

Type a date or confirm one in the calendar, then confirm the time separately. Cancel keeps
the previous parts. Edit the date text to clear it; Clear time clears the time. For years
0001 through 0099, and local days skipped by the host time zone, use typed date entry.

A complete enabled value submits once under `name`. Leave out `name` to omit submission.
An optional field can be fully empty. Partial or invalid entries are omitted from form data
and block interactive submission. `required` also makes an empty field invalid.

`onChange(value)` reports a user edit that changes the complete value, including a change
to `null`. Setters and resets are silent. `setDisabled(disabled)` controls disabled state;
a disabled parent fieldset is respected too. A native form reset restores the initial value
and closes both dialogs. `destroy()` removes the field and dialog hosts.
