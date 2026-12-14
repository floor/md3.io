---
created: 2026-12-13
updated: 2026-12-14
status: draft
---

# Scroll fields

A scroll field lets people choose a value from a finite or looping list by dragging, scrolling with a wheel, navigating with the keyboard, or switching to direct text input. Try the live [Playground](/components/scroll-fields/playground/) or the [six-field factory demo](/preview/scroll-field/). See the [M3 scroll fields overview](https://m3.material.io/components/scroll-fields/overview).

## Installation and imports

```js
// Vanilla JS factory
import createScrollField from 'material/components/scroll-field';
import 'material/elements/css/scroll-field';

// Web Component (<m-scroll-field>)
import 'material/elements/css/scroll-field';
import { defineScrollField } from 'material/components/scroll-field/element';
defineScrollField();
```

Framework wrappers (`material/react`, `material/vue`, `material/svelte`, `material/solid`) come when the field joins the main exports in a later 3.19 preview. Until then, register `<m-scroll-field>` once and render it in your template or JSX:

```tsx
// React / Vue / Svelte / Solid — register the custom element once
import 'material/elements/css/scroll-field';
import { defineScrollField } from 'material/components/scroll-field/element';
defineScrollField();

// Then render <m-scroll-field> in your template or JSX
// <m-scroll-field label="Minutes" values='[0,15,30,45]' value="15" loop />
```

## Examples

### Numbers (0–59)

```js
import createScrollField from 'material/components/scroll-field';

const minutes = createScrollField({
  label: 'Minutes',
  values: Array.from({ length: 60 }, (_, i) => i),
  value: 15,
  loop: true,
  size: 'small',
  format: (v) => String(v).padStart(2, '0'),
  onChange: ({ value }) => console.log('Committed:', value),
});

document.body.append(minutes.element);
```

### Value and unit

Pair two fields side by side to select a measurement and its unit.

```html
<m-scroll-field label="Temp" values='[68,69,70,71,72,73,74]' value="72" size="small"></m-scroll-field>
<m-scroll-field label="Unit" values='["°F","°C"]' value="°F" size="small"></m-scroll-field>
```

### Strings

```html
<m-scroll-field
  label="Size"
  values='["XS","S","M","L","XL"]'
  value="M"
  size="medium"
  loop
></m-scroll-field>
```

### Long list with steps

Use stepped intervals instead of five-digit consecutive numbers so scrolling stays fast.

```js
import createScrollField from 'material/components/scroll-field';

const calories = createScrollField({
  label: 'Calories',
  values: Array.from({ length: 40 }, (_, i) => (i + 1) * 50),
  value: 450,
  size: 'large',
  format: (v) => Number(v).toLocaleString('en'),
});
```

### Text input

Clicking the active value or pressing `Space`/`Enter` opens inline text input when `textInput` is enabled. Pair standalone fields with a nearby toggle button for keyboard users.

```js
import createScrollField from 'material/components/scroll-field';

const count = createScrollField({
  label: 'Quantity',
  values: Array.from({ length: 100 }, (_, i) => i),
  value: 42,
  textInput: true,
  inputMode: 'numeric',
  onChange: ({ value }) => console.log('Committed:', value),
});

// Toggle between scroll and text-input modes programmatically:
count.toggleMode();
```

## Server rendering

`<m-scroll-field>` supports declarative Shadow DOM server rendering via `material/ssr`.

```ts
import { renderElement } from 'material/ssr';

const html = renderElement('m-scroll-field', {
  label: 'Minute',
  values: JSON.stringify(Array.from({ length: 60 }, (_, i) => i)),
  value: '15',
  size: 'small',
  loop: true,
});
```

## API

### Options (`ScrollFieldConfig`)

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `values` | `readonly (ScrollFieldValue \| ScrollFieldOption)[]` | — | Ordered list of selectable values (numbers, strings, or `{ value, label?, disabled? }`) |
| `value` | `number \| string` | first allowed | Initial selected value |
| `loop` | `boolean` | `false` | Wraps continuously from last item to first |
| `size` | `'small' \| 'medium' \| 'large' \| 'auto'` | `'auto'` | Container width preset (`small` 100 dp, `medium` 120 dp, `large` 186 dp, or `auto`) |
| `sizing` | `'hug' \| 'fill' \| 'fixed'` | `'hug'` | Hug intrinsic width, fill container, or fixed width |
| `mode` | `'scroll' \| 'input'` | `'scroll'` | Initial interaction mode |
| `textInput` | `boolean` | `true` | Allows clicking the active value or pressing Space/Enter to switch to text input |
| `inputMode` | `'numeric' \| 'decimal' \| 'text'` | inferred | Virtual keyboard hint in text-input mode |
| `label` | `string` | `undefined` | Visible label above the field |
| `ariaLabel` | `string` | `label ?? 'Scroll field'` | Accessible name for the spinbutton and input |
| `disabled` | `boolean` | `false` | Disables scrolling, clicking, keyboard navigation, and text input |
| `error` | `boolean \| string` | `false` | Error highlight and optional message below the field |
| `format` | `(value) => string` | `String(value)` | Display formatter for rows and text input |
| `text` / `valueText` | `(value) => string` | `format(value)` | Spoken formatter for `aria-valuetext` |
| `isAllowed` / `allowed` | `(value) => boolean` | `() => true` | Predicate disabling specific values |
| `onInput` | `(e: ScrollFieldEvent) => void` | `undefined` | Fired live as the active row changes during scroll or typing |
| `onChange` | `(e: ScrollFieldEvent) => void` | `undefined` | Fired when scrolling settles or text input commits |
| `onSelect` | `(value, final: boolean) => void` | `undefined` | Fired on both live (`final: false`) and settled (`final: true`) changes |
| `onTyped` | `() => void` | `undefined` | Fired when a complete value has been typed |

### Web component attributes

| Attribute | Type | Default | Description |
|-----------|------|---------|-------------|
| `label` | `string` | — | Visible label above the field |
| `aria-label` | `string` | — | Accessible name |
| `values` | JSON array or comma-separated string | `[]` | Selectable values |
| `value` | `string` | — | Current selected value |
| `loop` | `boolean` | `false` | Wrap continuously at ends |
| `size` | `'small' \| 'medium' \| 'large' \| 'auto'` | `'auto'` | Width preset |
| `sizing` | `'hug' \| 'fill' \| 'fixed'` | `'hug'` | Width sizing mode |
| `mode` | `'scroll' \| 'input'` | `'scroll'` | Interaction mode |
| `disabled` | `boolean` | `false` | Disables the field |
| `error` | `string` | — | Error state and supporting message |

To disable direct text input, use the `textInput: false` option on `createScrollField`.

### Events

Both the factory root element and `<m-scroll-field>` dispatch bubbling `CustomEvent<ScrollFieldEvent>` events (`detail: { value, index, mode, final }`):

| Event | Description |
|-------|-------------|
| `input` | Emitted live while scrolling or typing (`final: false`) |
| `change` | Emitted on snap settle or text-input commit (`final: true`) |
| `mode` | Emitted when toggling between `'scroll'` and `'input'` |

### Methods (`ScrollFieldComponent`)

| Method | Description |
|--------|-------------|
| `getValue()` / `setValue(value, { animate?, force? })` / `update(value)` | Read or update the selected value |
| `getIndex()` / `setIndex(index, { animate?, force? })` | Read or update the selected 0-based index |
| `getValues()` / `setValues(values)` | Read or replace the items list |
| `getMode()` / `setMode(mode)` / `toggleMode()` | Read or switch between `'scroll'` and `'input'` |
| `isDisabled()` / `setDisabled(disabled)` | Read or toggle disabled state |
| `setError(error)` | Set or clear the error state and message |
| `isMoving()` / `stop(finish?)` | Check or stop active scroll animation |
| `syncBounds()` / `focus()` / `destroy()` | Re-measure geometry, focus container, or tear down listeners |
| `on(event, handler)` / `off(event, handler)` | Subscribe or unsubscribe to component events |

### CSS custom properties

| Token | Default | Description |
|-------|---------|-------------|
| `--mtrl-scroll-field-height` | `200px` | Container height |
| `--mtrl-scroll-field-min-width` | `100px` (`small`), `120px` (`medium`), `186px` (`large`) | Minimum container width |
| `--mtrl-scroll-field-width` | `120px` | Fixed container width (`sizing="fixed"`) |
| `--mtrl-scroll-field-padding-inline` | `16px` (`24px` for `large`) | Horizontal container padding |
| `--mtrl-scroll-field-item-height` | `52px` | Row content height |
| `--mtrl-scroll-field-items-gap` | `16px` | Vertical gap between rows |
| `--mtrl-scroll-field-active-font-size` / `-line-height` | `57px` / `64px` | Centred active value typography |
| `--mtrl-scroll-field-inactive-font-size` / `-line-height` | `45px` / `52px` | Inactive value typography |

## Accessibility

Measured against [M3's scroll fields accessibility guidance](https://m3.material.io/components/scroll-fields/accessibility), read 2026-12-14.

<!-- accessibility -->
