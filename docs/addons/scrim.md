---
created: 2026-12-15
updated: 2026-12-15
status: published
---

# Scrim

Scrim dims a positioned region of the page using the Material scrim colour. It is decorative (`aria-hidden="true"`) and stays out of the focus order; the application controls visibility and dismissal.

## Install

```install
material-addons material
```

## Create a scrim

```js
import 'material/styles/base';
import 'material-addons/styles';
import { createScrim } from 'material-addons/components/scrim';

const preview = document.createElement('section');
preview.style.position = 'relative';
const scrim = createScrim({ visible: true });
preview.append(scrim);
document.body.append(preview);
```

## Configuration

- `visible` controls initial visibility (defaults to `true`); toggle `scrim.hidden` to show or hide it at runtime.
- Override `--mtrl-scrim-opacity` on the containing block to change the default 32% opacity.
- Provide a separate keyboard-accessible control to dismiss the scrim.
