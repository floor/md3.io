---
created: 2026-12-15
updated: 2026-12-15
status: published
---

# Link preview cards

A link preview card gives readers context about a destination. Hovering over the link or focusing it opens the preview. Escape dismisses it, and activating the link follows its destination.

## Attach a preview to a link

Pass an anchor with an `href` as `trigger`. The description is required and the title is optional.

```js
import 'material/styles/base';
import 'material-addons/styles';
import { createPreviewCard } from 'material-addons/components/preview-card';

const trigger = document.createElement('a');
trigger.href = '/get-started/';
trigger.textContent = 'Installation';
document.body.append(trigger);

const preview = createPreviewCard({
  trigger,
  title: 'Install material',
  description: 'Install the package and import its styles.',
});
```

The card adds its description to the link's accessible description. Call `preview.destroy()` when removing the preview so the library restores the link's original description.

[Upstream browser example](https://github.com/floor/material-addons/blob/main/test/browser/preview-card.html).
