---
created: 2026-12-15
updated: 2026-12-15
status: published
---

# Scroll area

Scroll area gives overflowing content a named, keyboard-focusable region (`role="region"`, `tabindex="0"`) with Material scrollbar colours where supported.

## Install

```install
material-addons material
```

## Create a scroll area

```js
import 'material/styles/base';
import 'material-addons/styles';
import { createScrollArea } from 'material-addons/components/scroll-area';

const schedule = document.createElement('ul');
for (const session of ['Welcome', 'Design tokens', 'Accessibility', 'Discussion', 'Wrap-up']) {
  const item = document.createElement('li');
  item.textContent = session;
  schedule.append(item);
}

const area = createScrollArea({ label: 'Schedule sessions', children: [schedule] });
area.style.maxBlockSize = '10rem';
document.body.append(area);
```

## Configuration

- `label` (required) sets the region's `aria-label`; an empty label throws a `TypeError`.
- `children` appends initial nodes or strings into the scroll region.
- Set a height or `maxBlockSize` on the returned element so overflowing content scrolls with native keyboard, wheel, touch, and scrollbar interaction.
