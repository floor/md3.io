---
created: 2026-12-20
updated: 2026-12-20
status: published
---

# Virtual list

A virtual list renders a windowed Material list from keyed items: only the rows in view are drawn, however many items the list holds. It follows the [Virtual list README](https://github.com/floor/material-addons/blob/b666093eef1b0e2890cf59e5ce1b3c4b3fb2be53/src/components/virtual-list/README.md) in `material-addons`.

Material Design 3 has no dedicated Virtual list component, so this adapter makes no component-level conformance claim; it uses Material List anatomy and tokens. The adapter is factory-only: there is no element and no tag, and there is no server rendering. The peer range is Material `^3.20.1` for the core row renderer, and the runtime dependency is vlist `^3.12.0`.

## Create a list

```js
import { createVirtualList } from 'material-addons/virtual-list';
import 'material/styles';
import 'material-addons/styles';

const container = document.createElement('div');
container.style.height = '240px';
document.body.append(container);

const contacts = createVirtualList({
  container,
  ariaLabel: 'Workshop contacts',
  variant: 'segmented',
  items: [
    { id: 'ada', headline: 'Ada Morrison' },
    { id: 'kai', headline: 'Kai Alvarez' },
    { id: 'sam', headline: 'Sam Reed' },
  ],
});
```

The container is required, an element or a selector string, and it needs a defined width and height; a missing container throws a "Container not found" error. Each item needs a stable `id` whose string form is unique, plus Material row fields such as `headline`. Rows are core Material List items: headline, supporting text, overline, line count, leading and trailing slots, disabled state, inset dividers and subheaders. For a display list call the factory without a plugin tuple; give items a stable id and keep per-row heights known when content has a fixed height.

## Options

| Option | Default | Behaviour |
| --- | --- | --- |
| `container` | required | An element or selector string for a container with a defined width and height. |
| `items` | `[]` | Keyed entries. Each needs a stable `id` whose string form is unique, plus Material row fields such as `headline`. |
| `variant` | `"standard"` | `"segmented"` adds the core segmented list gap, row corners and selection shapes. |
| `orientation` | `"vertical"` | `"horizontal"` scrolls along the inline axis with the default 56 px cross size and inline insets. |
| `overscan` | vlist default | Number of extra rows mounted beyond the visible window. |
| `ariaLabel` | none | Accessible name placed on the list content element. |
| `item` | `{ height: 56 }` vertical, `{ width: 56 }` horizontal; `{ width: 280 }` horizontal with `carousel()` | Main-axis `height` or `width`, `gap`, `striped`, `estimatedHeight` and `estimatedWidth` for measured rows. With `autosize()`, the adapter writes a 56 px estimate when no fixed size or estimate is set; without it, 56 px fixed. Segmented gap defaults to 2 px; standard gap defaults to 0. |
| `status` | on for `data()` | Messages for the data() status area (`loading`, `empty`, `error`, `retry`), or `false` to omit it. |
| `reverse` | vlist default | Forwarded to vlist's scroll model. |
| `scroll` | vlist default | Forwarded to vlist's scroll configuration. |
| `defer` | vlist default | Forwarded to vlist's initial-render deferral. |

Fixed heights follow the core 56, 72 and 88 dp line minima. Set `item.height`, or a per-index function, when content uses a different fixed or measured size. The adapter owns `classPrefix`, `padding` and `item.template`, and caller values for those fields are ignored so Material row painting stays in control.

## Plugins and methods

Pass a plugin tuple as the second argument; the returned list keeps vlist's native methods, events and disposer without a proxy API. The list has no events of its own: its events are vlist's.

| Plugin | Behaviour | Methods |
| --- | --- | --- |
| `selection()` | Keyboard and pointer selection in single or multiple mode, pressed state and disabled skipping. | `select`, `deselect`, `toggleSelect`, `selectAll`, `clearSelection`, `getSelected`, `getSelectedItems`, `selectNext`, `selectPrevious` |
| `a11y()` | Listbox roles, active-option tracking and complete keyboard navigation when no selection plugin owns them. | none |
| `groups()` | Sorted group headers, sticky presentation header and data-index mapping. | `getGroupLayout` |
| `scrollbar()` | Overlay scrollbar with track, thumb, drag and keyboard support. | `refreshScrollbar` |
| `autosize()` | Measures natural row heights with one observer, pins them and re-measures loaded media. | `isMeasured`, `remeasure`, `setMeasuredSize`, `getMeasuredCount` |
| `data()` | Async pages, sparse placeholders, loading rows and status states. | `reload`, `loadVisibleRange`, `loadInitial`, `getTotal`, `setTotal` |
| `page()` | Document scrollport mode with live app-bar insets and sticky headers. | none |
| `snapshots()` | Anchor or legacy scroll capture and restore across list recreation. | `getScrollSnapshot`, `restoreScroll` |
| `materialSearch()` | vlist `search()` preset with highlighting scoped to the row text; pair with a core Search bar. | `setQuery`, `getQuery`, `nextMatch`, `prevMatch`, `getMatches`, `openSearch`, `closeSearch` |
| `materialSortable()` | vlist `sortable()` with the Material 48 dp handle target and themed ghost. | `isSorting` |
| `materialTransition()` | vlist `transition()` with Material enter and exit timings. | `insertItem`, `removeItem`, `removeItems` |
| `materialCarousel()` | vlist `carousel()` with Material presets, gaps, snap defaults and keylines. | `next`, `prev`, `goTo`, `getCarouselState` |

The plugins come from `vlist`; the `material*` helpers come from `material-addons/virtual-list/recipes`, and their styles from `material-addons/virtual-list/recipes.css`, which the base list does not carry. The returned list also exposes vlist's core API: `items`, `total`, `getItemAt`, `getIndexById`, `setItems`, `appendItems`, `prependItems`, `insertItem`, `updateItem`, `removeItem`, `removeItems`, `element`, `scrollToIndex`, `getScrollPosition`, `remeasureItem`, `on`, `off` and `destroy`. Update items immutably through those methods so mounted rows repaint from the new item identity.

Some combinations are rejected, and each throws vlist's explicit error: Carousel conflicts with Groups, AutoSize, Search, Sortable and Page; Search conflicts with Data, Tree and Carousel; action mode conflicts with Selection and A11y; Sortable conflicts with Grid, Masonry, Table, Tree and Carousel; Transition conflicts with Grid, Table and Masonry; duplicate plugins throw the duplicate-plugin error. Horizontal right-to-left lists throw vlist's explicit error; keep horizontal lists left-to-right.

## When to use it

Use the core List when every row can be drawn at once: its selectable rows use the same action button, interactive row class and state layer. The virtual list adds pool recycling, focus parking and delegated activation, so a list of thousands stays fast. Use it, with `materialCarousel()`, where a long horizontal strip would otherwise draw every slide; the virtual carousel keeps the core 28 dp corner token and cover media, wraps at its ends, and keeps the adapter's 8 px inline inset.

## Lifecycle

`destroy()` removes the list's DOM, pooled rows, row bindings, status components and plugin listeners, and it is safe to call twice. Recycling releases the adapter's classes and row bindings before a pooled host is repainted, so stale state does not leak into the next row.

## Accessibility

A display list uses native list semantics: the content is a `role="list"` with `role="listitem"` rows, dividers use `role="separator"` and subheaders use `role="presentation"`. The display content is a single tab stop so keyboard users can scroll the list, and group headings stay accessible inside their list item.

Adding `a11y()` or `selection()` turns the content into a listbox with a single tab stop and an active option. Options expose selected state, position and set size, and structural rows stay presentational. Keyboard navigation covers Arrow Up and Arrow Down, Home, End, Page Up and Page Down while skipping disabled rows, and Selection and A11y accept Space and Enter to select.

When the active option leaves the mounted window, its reference is cleared and restored by keyed ID when the row returns. Focus stays on the list content while rows recycle, selected rows keep their state, and disabled rows stay disabled. The data() status region announces loading, empty and errors; other application messages need your own status element.
