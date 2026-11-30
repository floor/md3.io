---
created: 2026-09-21
updated: 2026-11-30
status: published
---

# Lists

A list is a continuous, vertical index of text and images: a headline per row, with an
overline, supporting text, and leading and trailing content such as an icon, an avatar or a
time. Rows are one, two or three lines tall, and can be selected, one at a time or several.
See the [M3 list guidelines](https://m3.material.io/components/lists/overview).

## Usage

Each item has an `id` and a `headline`. By default a row is a button that selects it, and
choosing another row moves the selection.

```example
list:
  ariaLabel: Ideas for today
  items:
    - { id: walk, headline: Morning walk }
    - { id: read, headline: Read a chapter }
    - { id: cook, headline: Try a new recipe }
```

## Examples

### Anatomy

`supportingText` and `overline` make a row two or three lines tall; `lines` sets it. `leading`
and `trailing` are `{ type, content }`: an `icon`, `avatar`, `image` or `video` leading, and
an `icon` or `text` trailing. `{ kind: 'subheader' }` titles a group and `{ kind: 'divider' }`
separates one, `inset` to line up with the text. `trackSelection: false` makes the rows
display only.

```example
list:
  ariaLabel: Places
  trackSelection: false
  items:
    - { kind: subheader, headline: Places to explore }
    - { id: trail, headline: Mountain trail, supportingText: 5 km loop, leading: { type: icon, content: locationIcon }, trailing: { type: text, content: 40 min } }
    - { kind: divider, inset: true }
    - { id: garden, headline: Botanical garden, supportingText: Open until 6 pm, leading: { type: icon, content: locationIcon }, trailing: { type: text, content: 15 min } }
```

### Several selected

`multiSelect` lets rows be selected together, and `initialSelection` (or an item's
`selected`) sets the rows that start selected. A `disabled` row cannot be selected or focused.

```example
list:
  ariaLabel: Countries
  multiSelect: true
  initialSelection: [fr, jp]
  items:
    - { id: fr, headline: France }
    - { id: de, headline: Germany, disabled: true }
    - { id: jp, headline: Japan }
```

A choice emits `select` with `{ item, value, element, action, originalEvent, component, preventDefault, defaultPrevented }` before the selection moves;
`preventDefault()` leaves it where it was. Choosing the selected row again deselects it. The
web component dispatches `activate` with `{ value }`, then `change` with `{ value, values }`
when the selection moved. A trailing `control` or `custom` slot holds the app's own control; a
component instance — anything with an `element`, such as `createSwitch({})` — contributes its
element. A control with no accessible name of its own takes the row's headline as its name and
the supporting text as its description; a name the app gave always wins. With `trackSelection`,
a checkable control is the row's action too: a click on the row reaches it, and the row's
selected state follows the control's. A non-checkable trailing control stays independent, and a
click on it does not select the row. A trailing control is sized by its content; a
control that fills its container, such as a slider, is not a list-row control and goes
outside the row. `renderItem(item, index)` renders a row the app's
way. The list renders every item; for long or remote data, use
[vlist](https://vlist.io).

### Single-select listbox (`withSingleSelectListbox`)

For a list where the user picks one option with the WAI-ARIA single-select `listbox` pattern
(rather than action rows or multi-select checkboxes), wrap a `trackSelection: true, multiSelect: false`
list with `withSingleSelectListbox` from `material/components/list`:

```typescript
import { createList, withSingleSelectListbox } from 'material/components/list';

const list = withSingleSelectListbox(
  createList({
    ariaLabel: 'Billing cycle',
    trackSelection: true,
    multiSelect: false,
    initialSelection: ['annual'],
    items: [
      { id: 'monthly', headline: 'Monthly', supportingText: '$12 / month' },
      { id: 'annual', headline: 'Annual', supportingText: '$10 / month, billed yearly' },
    ],
  }),
  { indicator: 'leading' }, // 'leading' (default) | 'trailing' — places an inert radio indicator
);
```

- **Accessibility (`role="listbox"` / `role="option"`):** Sets `role="listbox"` on the list, `role="option"` with `aria-selected="true" | "false"` on each selectable row, and a single roving `tabindex="0"` stop on the selected (or first enabled) option.
- **Manual activation:** `ArrowDown`, `ArrowRight`, `ArrowUp`, `ArrowLeft`, `Home`, `End`, and printable-character typeahead move focus across enabled options and update the roving `tabindex="0"` while focus is inside the listbox (on `focusout`, `tabindex="0"` syncs back to the selected option); `Space`, `Enter`, or a pointer click activates and selects the option (setting `aria-selected="true"` and firing `select`).
- **Constraints:** Refuses `multiSelect: true`, rows with interactive secondary actions, and link rows (`href`). Pages that do not import `withSingleSelectListbox` pay `0 B`.

For a lean standalone popup rather than a list in the page, the opt-in
`material/components/listbox` entry (with `material/styles/listbox`) provides a synchronous
single-selection popup following the APG select-only combobox pattern: flat text options,
separate active and committed state, keyboard and typeahead interaction, disabled options and
top-layer placement. Import is SSR-safe; construction is client-only.

## API

<!-- API: generated from mtrl's types and <m-list>'s spec in a later step. Until then these
tables are hand-written: keep them in line with the code, and add no prose restating them. -->

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `items` | `ListItem[]` | `[]` | The rows, subheaders and dividers |
| `renderItem` | `(item, index) => HTMLElement` | the anatomy | Renders a row's content |
| `trackSelection` | `boolean` | `true` | Rows are buttons that select; `false`, display only |
| `multiSelect` | `boolean` | `false` | Several rows selected at once |
| `initialSelection` | `(string \| number)[]` | `undefined` | The ids selected at creation |
| `ariaLabel` | `string` | `undefined` | The list's accessible name |
| `animate` | `boolean` | `false` | Whether `scrollToItem()` and `scrollToIndex()` scroll smoothly by default |
| `rowSpacing` | `'uniform' \| 'lines'` | `'uniform'` | Segmented lists: 10dp above and below every row, or `lines`, by the row's lines as in 3.16. From 3.17 |
| `tone` | `'surface' \| 'surface-container'` | `'surface'` | Segmented lists: the unselected rows' color. From 3.17 |
| `class` | `string` | `undefined` | Additional CSS classes |
| `prefix` | `string` | `'mtrl'` | Prefix for CSS class names |
| `componentName` | `string` | `'list'` | Component name used in class generation |

#### Items

| Field | Type | Description |
|-------|------|-------------|
| `kind` | `'item' \| 'subheader' \| 'divider'` | A row by default |
| `id` | `string \| number` | The row's id; its index without one |
| `headline` | `string` | The row's text; `text`, `title` or `name` stand in for it |
| `overline` / `supportingText` | `string` | The line above and the lines below the headline |
| `lines` | `1 \| 2 \| 3` | The row's height; inferred from the text without it |
| `leading` | `ListSlot` | `{ type: 'icon' \| 'avatar' \| 'image' \| 'video' \| 'text' \| 'control' \| 'custom', content }`. A component instance — anything with an `element`, such as `createSwitch({})` — contributes its element |
| `trailing` | `ListSlot` | The same, at the end. A control with no accessible name of its own takes the row's headline as its name and the supporting text as its description; a name the app gave always wins. With `trackSelection`, a checkable control is the row's action too: a click on the row reaches it, and the row's selected state follows the control's |
| `selected` / `disabled` | `boolean` | Selected at creation; not selectable |
| `inset` | `boolean` | A divider lined up with the text |

### Methods

| Method | Returns | Description |
|--------|---------|-------------|
| `getSelectedItems()` / `getSelectedItemIds()` | `ListItem[]` / `string[]` | The selection |
| `isItemSelected(id)` | `boolean` | Whether a row is selected |
| `selectItem(id)` / `deselectItem(id)` | `ListComponent` | Adds a row to the selection, or removes it |
| `setSelection(ids)` / `clearSelection()` | `ListComponent` | Replaces or clears the selection |
| `refresh()` | `Promise<ListComponent>` | Renders the items again, from the array the list holds |
| `getAllItems()` / `getVisibleItems()` | `ListItem[]` | The items, all of them in both cases |
| `scrollToItem(id, position?, animate?)` | `ListComponent` | Scrolls a row into view: `'start'`, `'center'` or `'end'` |
| `scrollToIndex(index, position?, animate?)` | `Promise<ListComponent>` | The same, by index |
| `isLoading()` / `hasNextPage()` | `boolean` | Always `false` |
| `on(event, handler)` / `off(event, handler)` | `ListComponent` | Events |
| `destroy()` | `void` | Removes the list and its listeners |

### Events

| Event | Payload | Description |
|-------|---------|-------------|
| `select` | `{ item, value, element, action, originalEvent, component, preventDefault, defaultPrevented }` | A row was chosen, before the selection moves |
| `load` | `{ items, loading, hasNext, hasPrev, component }` | The items were rendered, at creation and on `refresh()` |
| `scroll` | `{ event, element, originalEvent }` | The list scrolled |

`element` is always the row; `action` is the row's primary button, the node that carried the
activation.

## Accessibility

- The list is a `list` named by `ariaLabel`, each row a `listitem`, a divider a `separator`.
- A selectable row holds a button named by the headline and described by the supporting text,
  with `aria-pressed` for its selection. With `trackSelection`, each row's action is a button
  with `aria-pressed`: that is this option's contract and it stays. For a single-select listbox
  of options (`role="listbox"` and `role="option"` with `aria-selected`), wrap the list with
  `withSingleSelectListbox`. `Up`, `Down`, `Home` and `End` move between
  the enabled rows; `Enter` or `Space` selects.
- A disabled row is `aria-disabled` and its button disabled. Leading icons are hidden from
  assistive tech. A trailing control without a name of its own is named by the row's headline
  and described by its supporting text; a name the app gives — `ariaLabel`, a label, an
  `aria-labelledby` — wins.

## Styling

A selected row has the `secondary-container` color and 16dp corners.

```css
.mtrl-list { }
.mtrl-list__content, .mtrl-list__subheader, .mtrl-list__divider, .mtrl-list__divider--inset, .mtrl-list__empty { }
.mtrl-list__item, .mtrl-list__item--two-line, .mtrl-list__item--three-line { }
.mtrl-list__item--selected, .mtrl-list__item--disabled, .mtrl-list__action { }
.mtrl-list__text, .mtrl-list__overline, .mtrl-list__headline, .mtrl-list__supporting { }
.mtrl-list__leading, .mtrl-list__leading--icon, .mtrl-list__leading--avatar, .mtrl-list__leading--image, .mtrl-list__leading--video { }
.mtrl-list__trailing, .mtrl-list__trailing--icon, .mtrl-list__trailing--text { }
```

## Measurements

From Compose's `ListItem` and `ListTokens`:

| Attribute | Value |
|-----------|-------|
| Row | 56dp one line, 72dp two, 88dp three; 16dp between its parts |
| Padding | 8dp top and bottom (12dp for three lines), 16dp at the sides |
| Text | Headline Body Large `on-surface`; overline Label Small and supporting text Body Medium, `on-surface-variant` |
| Leading | Icon 24dp; avatar 40dp; image 56dp; video 100 × 56dp (114 × 64dp in three lines) |
| Trailing text | Label Small |
| Subheader | Label Large, `on-surface-variant` |
| Divider | 1dp `outline-variant`; inset 72dp from the start and 16dp from the end |
| Focus | A 2dp `secondary` ring inside the row |
