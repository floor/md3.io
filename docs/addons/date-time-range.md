---
created: 2026-12-15
updated: 2026-12-15
status: published
---

# Date-time range

Date-time range selects a local start and end date and time (`YYYY-MM-DDTHH:mm/YYYY-MM-DDTHH:mm`) using Material's range calendar and minute-precision time dialogs, plus direct date entry.

## Install

```install
material-addons material
```

## Create a date-time range

```js
import 'material/styles/base';
import 'material-addons/styles';
import { createDateTimeRange } from 'material-addons/components/date-time-range';

const range = createDateTimeRange({
  label: 'Workshop window',
  name: 'workshopWindow',
  value: '2026-03-08T02:30/2026-03-08T04:00',
  required: true,
});

document.body.append(range.element);
```

## Configuration

- `label` (required) sets the fieldset legend and accessible name.
- `name` sets the form field name for native `FormData` submission.
- `value` takes a complete `YYYY-MM-DDTHH:mm/YYYY-MM-DDTHH:mm` civil range or `null`.
- `required` and `disabled` control native form validation and disabled state.
- `onChange(value)` fires when user edits change the complete value (including `null`).
