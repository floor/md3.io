---
created: 2026-12-20
updated: 2026-12-20
status: published
---

# Accordion

Group related sections in a table-shaped disclosure list with the Material Drawer reveal motion. Use Accordion for a cohesive set of sections or expandable table rows; use [Expansion panel](/addons/expansion-panel/) for standalone panels, or [List](/components/list/) when items navigate or select without disclosing panels.

Material Design 3 has no dedicated Accordion component, so this Accordion makes no component-level conformance claim. It composes core Material Drawer motion and state styles with general Material tokens. See the [Accordion README](https://github.com/floor/material-addons/blob/d86f28bc955c0049b2590e6b7742c0571150ee5d/src/components/accordion/README.md) in `material-addons`.

## Install

```install
material-addons material
```

## Import and styles

Import `createAccordion` from `material-addons/components/accordion` alongside `material/styles` and `material-addons/styles`. The peer range is Material `^3.20.1`, and the Accordion adds no runtime dependency.

```javascript
import 'material/styles';
import 'material-addons/styles';
import { createAccordion } from 'material-addons/components/accordion';

const details = createAccordion({
  rows: [
    {
      id: 'schedule',
      title: 'Schedule',
      supportingText: 'Tuesday, 10:00–12:00',
      expanded: true,
      content: 'Doors open at 09:45. Bring a laptop for the working session.',
    },
    {
      id: 'venue',
      title: 'Venue',
      badge: 'Room 4',
      renderContent: () => 'The workshop meets in the second-floor studio.',
    },
  ],
});

document.body.append(details.element);
```

## Web Component

The element form is `<m-accordion-list>` from `material-addons/elements/accordion`, with its shadow styles in `material-addons/elements/css/accordion`. The legacy `<m-accordion>` element belongs to the expansion panel and stays unchanged.

```html
<script type="module">
  import 'material/styles';
  import 'material-addons/elements/css/accordion';
  import { defineAccordionList } from 'material-addons/elements/accordion';

  defineAccordionList();

  const list = document.querySelector('m-accordion-list');
  list.rows = [
    {
      id: 'schedule',
      title: 'Schedule',
      supportingText: 'Tuesday, 10:00–12:00',
      expanded: true,
      content: 'Doors open at 09:45. Bring a laptop for the working session.',
    },
    {
      id: 'venue',
      title: 'Venue',
      badge: 'Room 4',
      content: 'The workshop meets in the second-floor studio.',
    },
  ];
</script>
<m-accordion-list variant="surface" dividers="full"></m-accordion-list>
```

Its scalar options are attributes for `layout`, `multiple`, `density`, `variant`, `dividers`, `chevron`, `motion`, `expandable` and `sort`. Its `rows`, `columns`, `total` and `sort` properties mirror the factory options, and it emits `open`, `close`, `toggle` and `sort` events.

## Options

| Option | Default | Behaviour |
| --- | --- | --- |
| `rows` | `[]` | Rows in display and keyboard order. |
| `layout` | `"sections"` | `"sections"` is the one-column table; `"table"` renders the CSS-grid table with columns, groups and an optional total. |
| `columns` | One Section column keyed `title` | Table columns: `key`, `title`, `align` (`"start"` or `"end"`), `width`, `sortable` and `format(value, row?)`; total cells pass no row. |
| `total` | `false` | Optional total row values keyed by column, rendered last in title-small with a divider above. |
| `sort` | `false` | `false`, an initial `{ key, direction }`, or `"auto"` to sort rows locally while keeping each group's open state. |
| `expandable` | Rows with content | `"all"`, `"none"` or a predicate deciding which rows disclose. |
| `multiple` | `false` | `true` lets several rows stay open; `false` opens one at a time. |
| `density` | `0` | Material density step `0` to `-3`, scaling row height down 4 px per step to a 44 px floor. |
| `variant` | `"surface"` | `"plain"` is transparent; `"surface"` is the table surface; `"surface-container"` uses the surface-container-low shell with an open panel on surface. |
| `dividers` | `"full"` | `"full"`, `"inset"` (16 px logical start) or `"none"`. |
| `chevron` | `"end"` | `"start"` or `"end"`, or an object with a position and a custom icon node or markup string. The default icon is the core expand-more glyph. |
| `motion` | `true` | `false` removes the transitions; reduced motion is always honoured. |
| `onOpen`, `onClose`, `onToggle`, `onSort` | none | Callbacks for the matching events. |

### Row fields

| Field | Default | Behaviour |
| --- | --- | --- |
| `id`, `title` | `id` required; `title` required in sections layout | Unique non-empty id. In sections layout `title` is the visible label and button name with supporting text and badge; in table layout the first cell shows the first column cell value with `title` as fallback. |
| `supportingText` | none | Secondary body-small line under the title in the sections layout. |
| `leadingIcon` | none | Decorative 24 px leading icon node in the sections layout. |
| `badge` | none | Optional trailing text shown after the title in the sections layout. |
| `expandable` | Per `expandable` | Per-row override of the disclosure control. |
| `expanded` | `false` | Starts open; single mode honours the first expanded eligible row. |
| `disabled` | `false` | Disables the row and its controls. |
| `cells` | none | Table cell values keyed by column or in column order; the first column labels the disclosure. |
| `children` | none | Table sub-rows revealed inside the group panel and indented at the logical start; with `content` or `renderContent`, both show, sub-rows first. |
| `content` | none | String, node or component with an element and optional `destroy` inserted at creation; in table layout it renders in a spanning row below any sub-rows. |
| `renderContent` | none | Creates content or a component on first expansion, takes precedence over `content`, and renders in a spanning row below any sub-rows. |
| `onAction` | none | Adds a separate action button beside the disclosure toggle in the sections layout. |

## Events and API

Listen with `on` and `off` for the `open`, `close`, `toggle` and `sort` events. `open`, `close` and `toggle` detail carries `id` and `expanded`; `sort` detail carries `key` and `direction`. The matching callbacks receive the same details.

| Method | Behaviour |
| --- | --- |
| `open(id)`, `close(id)`, `toggle(id)` | Expand or collapse one row, emitting the matching events. |
| `openAll()`, `closeAll()` | Open every expandable enabled row in multiple mode, or the first one in single mode; close all open rows. |
| `isOpen(id)`, `getExpanded()` | Read one row or the open row ids. |
| `setExpanded(id, expanded)` | Silently sets state without events. |
| `updateRow(id, patch)` | Replaces a row's fields and rebuilds while preserving open state. |
| `setRows(rows)` | Replaces the rows and keeps open state for retained rows. |
| `setColumns(columns)`, `setTotal(total)` | Replace the table columns or total row. |
| `setSort(sort)` | Sets manual or automatic sorting and refreshes the column sort state. |
| `destroy()` | Removes listeners, ripple bindings, row DOM and the root; safe to call twice. |

## Styling and lifecycle

The default surface uses body-medium rows, outline-variant dividers and surface tones. The table layout adds a label-large header row on `surface-container`, end-aligned tabular numbers, indented sub-rows and a title-small total row.

Hover, focus, pressed and ripple states use core Drawer state-layer rules and the core ripple; the focus ring is the core 3 dp secondary ring. Forced colours use `CanvasText` and `Highlight` system colours.

All motion uses core Drawer section tokens and springs; reduced motion and `motion: false` remove the transitions. Rich panel content reflows with the grid track and is never destroyed on collapse; `destroy()` releases controls, ripple bindings, lazy content and created components that expose `destroy`.

## Accessibility

In the sections layout each disclosure is a native button inside an `h3` heading, with `aria-expanded` and `aria-controls` for its panel. Action and split toggle buttons sit in the same `h3` heading as separate siblings, so interactive content is never nested. In the table layout the disclosure button sits in the first cell of its row.

The table layout carries `role="table"`, with rowgroups for the header, each group and the total, and rows, columnheaders and cells inside them. Sub-rows are rows in their group; rich panels expose a single spanning cell. Sortable column headers carry `aria-sort` and wrap native sort buttons. Collapsed panels are `inert`, hiding sub-rows and rich content from the accessibility tree.

Closed panels are `inert` and visibility-hidden after the reveal; focus inside a panel returns to its toggle before collapse, including inside a shadow root. `Tab` visits every enabled control in order. `ArrowDown`, `ArrowUp`, `Home` and `End` move between enabled controls and skip disabled rows; `Enter` and `Space` toggle the focused disclosure and activate sort buttons.

The Accordion adds no live region. Write state changes into your own status element when application announcements are needed.
