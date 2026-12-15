---
created: 2026-12-15
updated: 2026-12-15
status: published
---

# Time text

Show the current time in a locale and time zone, as a semantic inline `<time>` element.
The clock updates at each minute boundary. This page follows [material-addons main](https://github.com/floor/material-addons/tree/main/src/components/time-text#time-text).

## Create a clock

```js
import 'material/styles/base';
import 'material-addons/styles';
import { createTimeText } from 'material-addons/components/time-text';

const clock = createTimeText({
  options: { locale: 'en-GB', timeZone: 'Europe/Lisbon', hourCycle: 'h23' },
});
document.body.append(clock.element);
// When the view is removed: clock.destroy();
```

## Display options

`options.locale` accepts a BCP 47 tag or fallback list. `options.timeZone` is an IANA zone,
such as `Europe/Lisbon` or `America/New_York`. `options.hourCycle` accepts `h11`, `h12`,
`h23` or `h24`. Pass `null` to reset an option to the runtime default.
An unusable locale or zone falls back to the runtime locale and zone.

`setOptions(options)` and `update({ options })` patch the display settings and realign the
minute timer. `getOptions()` returns a shallow snapshot. The `datetime` attribute carries
the ISO instant corresponding to the displayed time. No tick events or live region are added.
The timer pauses while the document is hidden, then reads the current time when it becomes visible.

## Web component

```html
<script type="module">
  import 'material/styles/base';
  import 'material-addons/elements/css/time-text';
  import { defineTimeText } from 'material-addons/elements/time-text';
  defineTimeText();
</script>
<p>Lisbon time: <m-time-text locale="en-GB" time-zone="Europe/Lisbon" hour-cycle="h23"></m-time-text></p>
```

The element also exposes an `options` property. It cleans up when disconnected and rebuilds
when reconnected. This original add-on uses Material colour and type tokens; it makes no
standalone Material Design 3 component conformance claim.
