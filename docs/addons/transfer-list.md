---
created: 2026-12-15
updated: 2026-12-15
status: published
---

# Transfer list

Use a transfer list to choose which items belong in a set. Select rows in either pane and use a move button to propose transferring them to the other pane.

## Choose report columns

```js
import 'material/styles';
import 'material-addons/styles';
import { createTransferList } from 'material-addons/components/transfer-list';

const transfer = createTransferList({
  data: {
    source: [{ id: 'status', label: 'Status' }, { id: 'owner', label: 'Owner' }],
    target: [{ id: 'title', label: 'Title' }],
  },
  options: { ariaLabel: 'Report columns', sourceLabel: 'Available columns', targetLabel: 'Shown columns' },
});
transfer.on('change', ({ source, target }) => transfer.setData({ source, target }));
document.body.append(transfer.element);
```

Each item needs a stable `id`. The change event provides the proposed pane contents. Apply them with `setData` or `update`. Provide a status announcement if people need confirmation of an accepted move.

The `<m-transfer-list>` element exposes the `data` and `options` properties and emits the proposal as the `change` event's detail.

[Upstream Transfer list guide](https://github.com/floor/material-addons/blob/main/src/components/transfer-list/README.md#transfer-list).
