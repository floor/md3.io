---
created: 2026-12-03
updated: 2026-12-03
status: published
---

# Segmented buttons

A segmented button sets two to five options side by side: one chosen, as radio buttons do, or
any number, as checkboxes do. Use it to choose an option, switch views or sort. See the
[M3 segmented button guidelines](https://m3.material.io/components/segmented-buttons/overview).

material 3.17 deprecates it: M3 Expressive recommends the connected
[button group](button-group.md) instead. It stays available as an opt-in entry, outside the
`material` index and the `material/elements` registry.

## Usage

The factory comes from `material/components/segmented-button`, its stylesheet from
`material/styles/segmented-button`. The web component is
`material/components/segmented-button/element`, with `material/elements/css/segmented-button`
and `material/elements/css/ripple`; each framework has its own entry,
`material/react/segmented-button` and the like.

```example
segmented-button:
  ariaLabel: Calendar view
  segments:
    - { text: Day, value: day }
    - { text: Week, value: week, selected: true }
    - { text: Month, value: month }
```

The web component's `change` carries the `value`: one string in a single-select button, an
array in a multi-select one. The factory's carries `value` as an array either way, with the
`selected` segments and the `oldValue`.

## Examples

### Multi-select

`mode: 'multi'` lets people choose any number of segments, none included.

```example
segmented-button:
  mode: multi
  ariaLabel: Price range
  segments:
    - { text: $, value: '1' }
    - { text: $$, value: '2', selected: true }
    - { text: $$$, value: '3', selected: true }
    - { text: $$$$, value: '4' }
```

### Density

`density` is `default`, `comfortable` or `compact`: 40, 36 or 32px tall. Only the height
changes.

```example
segmented-button:
  density: compact
  ariaLabel: Calendar view
  segments:
    - { text: Day, value: day, selected: true }
    - { text: Week, value: week }
    - { text: Month, value: month }
```

## API

<!-- API: hand-written from material 3.17's types (dist/components/segmented-button/index.d.ts
and element.d.ts): keep them in line with the code, and add no prose restating them. -->

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `segments` | `SegmentConfig[]` | `[]` | The segments, two to five |
| `mode` | `'single' \| 'multi'` | `'single'` | One segment chosen, or any number |
| `density` | `'default' \| 'comfortable' \| 'compact'` | `'default'` | 40, 36 or 32px tall |
| `disabled` | `boolean` | `false` | Disables every segment |
| `ariaLabel` | `string` | — | The group's accessible name |
| `ripple` | `boolean` | `true` | The press ripple |
| `class` | `string` | — | Extra classes on the component's element |
| `prefix` | `string` | `'mtrl'` | Prefix for CSS class names |
| `on` | `{ change }` | — | A `change` listener registered at creation |

A segment takes `text`, `icon`, `value`, `selected`, `disabled`, `ariaLabel`, `checkmarkIcon`
and `class`. On the web component, each is an `<m-segment>` child with `label` (or its text),
`icon`, `value`, `selected`, `disabled` and `checkmark-icon`; the host takes `mode`,
`density`, `disabled`, `aria-label` and `value`, comma-separated when it is multi-select.

### Methods

| Member | Returns | Description |
|--------|---------|-------------|
| `element` | `HTMLElement` | The component's element |
| `segments` | `Segment[]` | The segments, each with `element`, `value`, `isSelected()`, `setSelected()`, `isDisabled()` and `setDisabled()` |
| `getSelected()` / `getValue()` | `Segment[]` / `string[]` | The selected segments, or their values |
| `select(value)` / `deselect(value)` | `SegmentedButtonComponent` | Selects or deselects a segment |
| `enable()` / `disable()` / `isDisabled()` | `SegmentedButtonComponent` / `boolean` | The whole button's disabled state |
| `enableSegment(value)` / `disableSegment(value)` | `SegmentedButtonComponent` | One segment's disabled state |
| `setDensity(density)` / `getDensity()` | `SegmentedButtonComponent` / `string` | The density |
| `on(event, handler)` / `off(event, handler)` | `SegmentedButtonComponent` | Events |
| `destroy()` | `void` | Removes the component |

### Events

| Event | Payload | Description |
|-------|---------|-------------|
| `change` | `{ selected, value, oldValue }` | The selection changed. On the web component, `{ value }` |

## Accessibility

<!-- accessibility -->

## Styling

```css
.mtrl-segmented-button { }                   /* --mtrl-segmented-button-height, -outline-width, -icon-size */
.mtrl-segmented-button--density-comfortable, .mtrl-segmented-button--density-compact { }
.mtrl-segmented-button__segment, .mtrl-segmented-button__segment--selected { }
.mtrl-segmented-button__content, .mtrl-segmented-button__checkmark, .mtrl-segmented-button__text { }
```
