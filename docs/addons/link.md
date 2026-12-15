---
created: 2026-12-15
updated: 2026-12-15
status: published
---

# Link

Link creates a native `<a>` element with Material color, type, and focus styling for navigating to another page or section.

## Install

```install
material-addons material
```

## Create a link

```js
import 'material/styles/base';
import 'material-addons/styles';
import { createLink } from 'material-addons/components/link';

const link = createLink({ label: 'View return policy', href: '#return-policy' });
document.body.append(link);
```

## Configuration

- `label` (required) sets the visible link text and accessible name; empty text throws a `TypeError`.
- `href` sets the destination URL or fragment on the native `href` attribute.
- `target` sets the browsing context target (setting `_blank` also adds `rel="noopener"`).
