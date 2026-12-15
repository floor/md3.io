---
created: 2026-12-15
updated: 2026-12-15
status: published
---

# Long list

Long list renders a virtualized list for very large collections on `vlist`. Rows are keyed by id so keyboard focus stays on the same row across updates, reorders, and scrolling, and consecutive rows sharing a `section` display a native heading above them.

## Install

```install
material-addons material
```

## Create a long list

```js
import 'material/styles/base';
import 'material-addons/styles';
import { createLongList } from 'material-addons/components/long-list';

const list = createLongList({
  data: {
    items: Array.from({ length: 1000 }, (_, index) => ({
      id: `row-${index}`,
      headline: `Row ${index}`,
      supportingText: index % 4 === 0 ? `Detail for row ${index}` : undefined,
      section: `Section ${Math.floor(index / 100) + 1}`,
    })),
  },
  options: { title: 'Activity', ariaLabel: 'Activity rows', height: 320 },
});

document.body.append(list.element);
```

## Configuration

- `data.items` takes objects with `id`, `headline`, and optional `supportingText` and `section`.
- `options.title`, `options.summary`, and `options.ariaLabel` label the collection.
- `options.height` sets the visible viewport height in pixels (default `360`); `options.headingLevel` sets the section heading tag level (`1`–`6`, default `3`).
- `update({ data, options })` replaces rows and patches options while preserving focus by row id.

## Web Component

```html
<script type="module">
  import 'material/styles/base';
  import 'material-addons/elements/css/long-list';
  import { defineLongList } from 'material-addons/elements/long-list';
  defineLongList();
</script>
<m-long-list title="Activity" aria-label="Activity rows" height="320"></m-long-list>
```
