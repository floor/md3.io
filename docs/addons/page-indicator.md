---
created: 2026-12-15
updated: 2026-12-15
status: published
---

# Page indicator

A page indicator shows where someone is in a paged view. It shows the page number and total as text. For views with up to seven pages, it also shows a dot for each page.

## Show gallery position

```js
import 'material/styles/base';
import 'material-addons/styles';
import { createPageIndicator } from 'material-addons/components/page-indicator';

const indicator = createPageIndicator({ label: 'Gallery position', current: 2, total: 5 });
document.body.append(indicator.element);

// When the gallery moves to the third photo:
indicator.setPosition(3);
```

Give the indicator an accessible label that names the view. Positions begin at one. Use the gallery or document viewer's existing navigation to change pages, then update the indicator.

[Upstream Page indicator guide](https://github.com/floor/material-addons/blob/main/src/components/page-indicator/README.md#page-indicator).
