---
created: 2026-12-15
updated: 2026-12-15
status: published
---

# Image list

Image list renders a labelled gallery of images in a responsive CSS grid. Each item carries its own alternative text and can add a caption and a native link.

## Install

```install
material-addons material
```

## Create an image list

```js
import 'material/styles/base';
import 'material-addons/styles';
import { createImageList } from 'material-addons/components/image-list';

const gallery = createImageList({
  data: {
    items: [
      { id: 'harbour', src: '/photos/harbour.jpg', alt: 'Boats in the harbour at dawn', caption: 'Harbour', href: '/photos/harbour' },
      { id: 'hills', src: '/photos/hills.jpg', alt: 'Rolling green hills', caption: 'Hills' },
    ],
  },
  options: { title: 'Walk photos', summary: 'Pictures from the harbour walk', ariaLabel: 'Walk photos' },
});

document.body.append(gallery.element);
```

## Configuration

- `data.items` takes objects with `id`, `src`, `alt`, and optional `caption` and `href`.
- `options.title` and `options.summary` render a visible heading and summary above the grid.
- `options.ariaLabel` names the gallery region (defaults to `"Image list"`).
- `update({ data, options })` replaces items and patches options while keeping focus on a surviving linked item.

## Web Component

```html
<script type="module">
  import 'material/styles/base';
  import 'material-addons/elements/css/image-list';
  import { defineImageList } from 'material-addons/elements/image-list';
  defineImageList();
</script>
<m-image-list title="Walk photos" summary="Pictures from the harbour walk" aria-label="Walk photos"></m-image-list>
```
