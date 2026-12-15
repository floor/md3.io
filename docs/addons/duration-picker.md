---
created: 2026-12-15
updated: 2026-12-15
status: published
---

# Duration picker

Edit an elapsed duration in hours, minutes and seconds. The fieldset legend names the group.
This page follows [material-addons main](https://github.com/floor/material-addons/tree/main/src/components/duration-picker#duration-picker).

## Create a picker

```js
import 'material/styles/base';
import 'material-addons/styles';
import { createDurationPicker } from 'material-addons/components/duration-picker';

const duration = createDurationPicker({
  label: 'Rest interval',
  name: 'restSeconds',
  value: 90,
  max: 7200,
});
document.body.append(duration.element);
// When the view is removed: duration.destroy();
```

This add-on is factory-only. Use it inside any framework's mount and cleanup hooks.
Its native numeric inputs use Material tokens; it makes no standalone Material Design 3
component conformance claim.

## Duration values

`getValue()` returns whole elapsed seconds or `null`. Zero is a complete duration.
Three blank inputs represent an empty duration. Fill all three parts and use zero for
unused units. Hours start at zero; minutes and seconds range from 0 to 59.
The optional `max` limits the total seconds and defaults to `Number.MAX_SAFE_INTEGER`.
The playground limits its examples to 7200 seconds, or two hours.

`setValue(value)` accepts a complete duration or `null`. An invalid write throws a
`RangeError` without changing the controls. Partial, invalid and out-of-bounds user edits
stay visible but return `null` and block submission. Setting `required` also makes an
empty duration invalid.

## Forms and lifecycle

A complete enabled duration submits one decimal integer under `name`, including `"0"`.
Leave out `name`, or use an empty name, to omit it. Empty, partial, invalid and disabled
values are omitted from form data.

`onChange(value)` fires only when a user edit changes the total-seconds value, including
when it becomes `null`. Setters and resets are silent. `setDisabled(disabled)` controls the
group, and a disabled parent fieldset is respected. A native form reset restores the
initial duration; a canceled reset keeps the edits. `destroy()` removes the picker.
