---
created: 2026-09-21
updated: 2026-12-21
status: published
---

# Text fields

A text field lets people enter free-form text: a name, an email address, a password, a
paragraph. Use one whenever the answer can't be picked from a list. It wraps a native
`<input>`, or a `<textarea>`, in the filled or outlined container, with a label that floats
out of the way, and optional icons, affixes and supporting text. See the
[M3 text fields guidelines](https://m3.material.io/components/text-fields/overview).

## Usage

`input` fires as the value changes, `change` when it is committed.

```example
text-field:
  label: Name
  name: name
  on change: save(value)
```

`variant` is `filled` (the default), `outlined`, or `baseline`, the filled field with a line under
it and 4dp top corners. `density: 'compact'` lowers the field from 56 to 40dp.
`type: 'multiline'` renders a `<textarea>`. Without a width from the page, a text field is 280dp
wide; any width you give it, or a stretching layout, wins.

A multi-line field starts at the single-line height and grows with its content. `maxRows`
caps that growth at a number of lines, and `rows` fixes the field at a number of lines from
the start; `rows` wins when both are set. Past the cap or the fixed height, the text scrolls
inside the field, below the floated label.

## Examples

### Supporting text and errors

Supporting text sits under the field and describes it. An action sets the error state: the
field and its supporting text take the error colors, and the input gets `aria-invalid`.
`setError(true, message)` shows a message in place of the supporting text, and
`setError(false)` restores it.

```example
text-field:
  label: Email
  type: email
  variant: outlined
  supportingText: We never share it
  action invalid:
    set supportingText: Enter a valid email address
    set error: true
```

### A character counter

With `maxLength`, the supporting text row ends with a counter, `0/160`, that follows typing and
`setValue()`. A limit set or removed later on the input (`<m-text-field maxlength>` does this)
adds or removes it. It describes the input, so a screen reader hears it with the field, not on
every keystroke, and it takes the error color while the field is in error.

```example
text-field:
  label: Bio
  maxLength: 160
  supportingText: A line about you
```

### Affixes and icons

`prefixText` and `suffixText` sit beside the value, such as a currency and a unit;
`leadingIcon` and `trailingIcon` take SVG markup. Their setters create the slot when the field
was built without it.

```example
text-field:
  label: Amount
  type: number
  prefixText: $
  suffixText: USD
  leadingIcon: labelIcon
```

### Connected fields

From 3.22, a group joins text fields and [selects](select.md) into one block, 2dp apart. Where two
fields meet, their corners are 4dp; the ends keep the variant's own corners: 16dp for filled and
outlined fields, 4dp at the top and square at the bottom for `baseline` ones. The fields stack, or
sit side by side with `orientation: 'horizontal'`. A field in error stands apart, with its own
corners all round, until the error clears.

```typescript fragment
import { createTextField, createTextFieldGroup } from 'material/components/text-field';

const address = createTextFieldGroup({
  ariaLabel: 'Address',
  fields: [
    createTextField({ label: 'Street', autocomplete: 'address-line1' }),
    createTextField({ label: 'City', autocomplete: 'address-level2' }),
    createTextField({ label: 'Postcode', autocomplete: 'postal-code' }),
  ],
});
document.body.append(address.element);
```

As web components, the fields are the group's children.

```html
<m-text-field-group aria-label="Address">
  <m-text-field label="Street" autocomplete="address-line1"></m-text-field>
  <m-text-field label="City" autocomplete="address-level2"></m-text-field>
  <m-text-field label="Postcode" autocomplete="postal-code"></m-text-field>
</m-text-field-group>
```

The group is a `role="group"` with the name you give it. It holds no value of its own: read each
field, and listen to each one.

### Text field suggestions

Pass a local list of suggestions to a filled or outlined field of type `text`,
`search`, `email`, `url` or `tel`. A string supplies both the label and the value.
An object can set a different value or disable an option.

```typescript fragment
import { createTextField } from 'material/components/text-field';

const field = createTextField({
  label: 'City',
  autocomplete: 'address-level2',
  suggestions: ['Paris', { text: 'London', value: 'London, UK' }],
});
```

For an `<m-text-field>`, set the element's `suggestions` property. Replace the
array to update the choices, or set it to `undefined` to remove the menu.

```typescript fragment
import { defineTextField } from 'material/elements';

defineTextField();
const city = document.querySelector('m-text-field')!;
city.suggestions = ['Paris', 'London'];
```

The field still accepts free text, and native `autocomplete` keeps its usual
meaning. The factory's optional `filter(row, query)` replaces the default
case-insensitive substring match. The menu shows the first 50 matches and
announces the total. Type more to narrow the results.

Up and Down move the highlight past disabled options. Enter accepts the
highlighted suggestion or keeps its normal form behaviour when no option is
highlighted. Escape and Tab dismiss the menu and preserve the typed text.
Selecting a suggestion fires `input` when the text changes and commits the
change on blur. The suggestions controller loads on first use.

## API

<!-- API: generated from mtrl's types and <m-text-field>'s spec in a later step. Until then these
tables are hand-written: keep them in line with the code, and add no prose restating them. -->

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `type` | `'text' \| 'password' \| 'email' \| 'number' \| 'tel' \| 'url' \| 'search' \| 'multiline'` | `'text'` | Input type; `multiline` renders a `<textarea>` |
| `variant` | `'filled' \| 'outlined' \| 'baseline'` | `'filled'` | Container style |
| `density` | `'default' \| 'compact'` | `'default'` | Field height: 56dp, or 40dp when compact (step `-4` on the `--mtrl-density` scale; type and 24dp icons stay unchanged) |
| `label` | `string` | `undefined` | The floating label |
| `controlLabelOnly` | `boolean` | `false` | Puts `ariaLabel` on the input alone, not on the wrapper too |
| `name` | `string` | `undefined` | The input's `name`, for forms |
| `value` | `string` | `''` | Initial value |
| `placeholder` | `string` | `' '` | Placeholder text; a single space when omitted, so the CSS can tell an empty field |
| `required` | `boolean` | `false` | The input's `required` |
| `disabled` | `boolean` | `false` | Renders the field non-interactive |
| `readonly` | `boolean` | `false` | The input's `readonly` |
| `maxLength` | `number` | `undefined` | The input's `maxlength`, and a character counter |
| `rows` | `number` | `undefined` | Multi-line only: the fixed visible line count; the text scrolls inside beyond it (`rows` on `<m-text-field>`) |
| `maxRows` | `number` | `undefined` | Multi-line only: the most lines the field grows to before it scrolls inside; ignored when `rows` is set (`max-rows` on `<m-text-field>`) |
| `pattern` | `string` | `undefined` | The input's validation `pattern` |
| `suggestions` | `(string \| { text, value?, disabled? })[]` | `undefined` | A local list of suggestions for a single-line field |
| `filter` | `(row, query) => boolean` | `undefined` | Replaces the suggestions' case-insensitive substring match |
| `autocomplete` | `string` | `undefined` | The input's `autocomplete` token |
| `inputMode` | `'none' \| 'text' \| 'decimal' \| 'numeric' \| 'tel' \| 'search' \| 'email' \| 'url'` | `undefined` | The input's `inputmode` virtual-keyboard hint (`<m-text-field inputmode>`) |
| `enterKeyHint` | `'enter' \| 'done' \| 'go' \| 'next' \| 'previous' \| 'search' \| 'send'` | `undefined` | The input's `enterkeyhint` key label (`<m-text-field enterkeyhint>`) |
| `leadingIcon` | `string` | `undefined` | HTML, usually an SVG, before the input |
| `trailingIcon` | `string` | `undefined` | HTML after the input |
| `trailingIconLabel` | `string` | `undefined` | Makes the trailing icon a button with this accessible name, emitting `trailing` when activated; without it the icon is decorative |
| `prefixText` | `string` | `undefined` | Static text before the value |
| `suffixText` | `string` | `undefined` | Static text after the value |
| `supportingText` | `string` | `undefined` | Helper text under the field |
| `error` | `boolean` | `false` | The error state |
| `class` | `string` | `undefined` | Extra CSS classes on the root |
| `prefix` | `string` | `'mtrl'` | Prefix for CSS class names |

#### A group of fields

What `createTextFieldGroup` takes. `<m-text-field-group>` takes `orientation`, `aria-label` and
`aria-labelledby`.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `fields` | `(TextFieldComponent \| SelectComponent \| HTMLElement)[]` | `[]` | The fields, in order |
| `orientation` | `'vertical' \| 'horizontal'` | `'vertical'` | Stacked, or side by side |
| `ariaLabel` | `string` | `undefined` | The group's accessible name |
| `ariaLabelledBy` | `string` | `undefined` | The `id` of the element that names it |
| `class` | `string` | `undefined` | Extra CSS classes on the group |
| `prefix` | `string` | `'mtrl'` | Prefix for CSS class names |

It returns `{ element, orientation, fields, destroy }`. `destroy()` removes the group's element;
destroy the fields yourself.

### Properties

| Property | Type | Description |
|----------|------|-------------|
| `element` | `HTMLElement` | The root: the field, then the supporting text row |
| `field` | `HTMLElement` | The container under the root: label, input, outline, icons and affixes. Anchor popovers to it, not to the root, so the supporting text row never pushes them down |
| `input` | `HTMLInputElement \| HTMLTextAreaElement` | The native control |
| `leadingIcon` / `trailingIcon` | `HTMLElement \| null` | The icon elements, when they exist |
| `supportingTextElement` | `HTMLElement \| null` | The supporting text on screen, when there is one |
| `prefixTextElement` / `suffixTextElement` | `HTMLElement \| null` | The affix elements, when they exist |

### Methods

#### Value and attributes

| Method | Parameters | Returns | Description |
|--------|------------|---------|-------------|
| `getValue()` / `setValue(value)` | `value: string` | `string` / `TextFieldComponent` | The input's value; setting it refreshes the empty state |
| `setAttribute(name, value)` / `getAttribute(name)` / `removeAttribute(name)` | `name: string, value: string` | `TextFieldComponent` / `string \| null` | An attribute of the input |

#### Appearance

| Method | Parameters | Returns | Description |
|--------|------------|---------|-------------|
| `setVariant(variant)` / `getVariant()` | `variant: 'filled' \| 'outlined' \| 'baseline'` | `TextFieldComponent` / `'filled' \| 'outlined' \| 'baseline'` | The container style |
| `setDensity(density)` / `getDensity()` | `density: 'default' \| 'compact'` | `TextFieldComponent` / `string` | The field height |
| `setLabel(text)` / `getLabel()` | `text: string` | `TextFieldComponent` / `string` | The floating label |

#### Icons and affixes

| Method | Parameters | Returns | Description |
|--------|------------|---------|-------------|
| `setLeadingIcon(html)` / `removeLeadingIcon()` | `html: string` | `TextFieldComponent` | The leading icon |
| `setTrailingIcon(html, label?)` / `removeTrailingIcon()` | `html: string, label?: string` | `TextFieldComponent` | The trailing icon; `label` makes it a button with that accessible name |
| `setPrefixText(text)` / `removePrefixText()` | `text: string` | `TextFieldComponent` | The prefix text |
| `setSuffixText(text)` / `removeSuffixText()` | `text: string` | `TextFieldComponent` | The suffix text |
| `updatePositions()` | none | `TextFieldComponent` | Recomputes the label and input padding, after you change the surroundings yourself; the setters above do it |

#### Supporting text and errors

| Method | Parameters | Returns | Description |
|--------|------------|---------|-------------|
| `setSupportingText(text, isError?)` / `removeSupportingText()` | `text: string, isError?: boolean` | `TextFieldComponent` | The helper text, optionally in the error style |
| `setError(error, message?)` | `error: boolean, message?: string` | `TextFieldComponent` | The error state, with an optional message in place of the helper text |
| `isError()` | none | `boolean` | Whether the field is in error |

#### State, events and lifecycle

| Method | Parameters | Returns | Description |
|--------|------------|---------|-------------|
| `enable()` / `disable()` | none | `TextFieldComponent` | The disabled state |
| `on(event, handler)` / `off(event, handler)` | `event: string, handler: Function` | `TextFieldComponent` | Adds or removes a listener |
| `destroy()` | none | `void` | Tears the component down and releases listeners |

### Events

| Event | Description | Data |
|-------|-------------|------|
| `input` | The value changed as the user types, or the browser autofilled it | `{ value, isEmpty, isAutofilled }` |
| `change` | The value was committed | `{ value, isEmpty, isAutofilled }` |
| `focus` / `blur` | The input took or lost focus | `{ isEmpty }` |

Autofill fires no keystrokes: it is detected and emitted as `input` with
`isAutofilled: true`. The web component's `input` and `change` carry `{ value }`.

## Accessibility

<!-- accessibility -->

## Styling

The root holds two children: the field, then the supporting text row, which exists only while
it holds a helper or a counter.

```text
.mtrl-text-field                root (element)
├─ .mtrl-text-field__field      the container (field): label, input, outline, icons, affixes
└─ .mtrl-text-field__supporting the row under it, in the flow
   ├─ .mtrl-text-field__helper  start
   └─ .mtrl-text-field__counter end
```

The row is in the flow: a helper that wraps pushes what follows down, and a field without one
is 56dp tall. Since mtrl 0.10 the label, input and slots are inside `__field`, not
direct children of the root: CSS written as `.mtrl-text-field > .mtrl-text-field__input` now goes
through the field, `.mtrl-text-field__field > …`. The `baseline` variant's focused line is
`.mtrl-text-field__field::before`.

```css
.mtrl-text-field { }
.mtrl-text-field--filled, .mtrl-text-field--outlined, .mtrl-text-field--baseline { }
.mtrl-text-field--density-compact, .mtrl-text-field--multiline { }
.mtrl-text-field--focused, .mtrl-text-field--empty, .mtrl-text-field--error, .mtrl-text-field--disabled { }
.mtrl-text-field__field, .mtrl-text-field__input, .mtrl-text-field__label { }
.mtrl-text-field__leading-icon, .mtrl-text-field__trailing-icon { }
.mtrl-text-field__prefix, .mtrl-text-field__suffix { }
.mtrl-text-field__supporting, .mtrl-text-field__helper, .mtrl-text-field__helper--error { }
.mtrl-text-field__counter { }
.mtrl-text-field__outline, .mtrl-text-field__outline--notched { }
.mtrl-text-field-group, .mtrl-text-field-group--vertical, .mtrl-text-field-group--horizontal { }
```

The label has no `--floating` class: it rises with the root's `--focused` and `--empty` classes
and the input's own state. The outlined border is an `__outline`, whose `__outline-notch` draws the
whole ring, with the label inside it. The 3.16 compatibility stylesheet shows the other two
segments, `__outline-leading` and `__outline-trailing`, and opens the notch around the label with
`__outline--notched`. The icon inset is in the stylesheet. An affix's
width is measured into `--mtrl-text-field-prefix-width` and `--mtrl-text-field-suffix-width`,
which is why `updatePositions()` exists.

Density (`--mtrl-density` or `density: 'compact'`, the scale's fourth step) changes a
container's height, never its type or its icons. The text field's `compact` option therefore
keeps Body Large and 24dp icons. A page that wants the old smaller compact text can apply it in
CSS:

```css
.mtrl-text-field--density-compact .mtrl-text-field__input,
.mtrl-text-field--density-compact .mtrl-text-field__label,
.mtrl-text-field--density-compact .mtrl-text-field__prefix,
.mtrl-text-field--density-compact .mtrl-text-field__suffix {
  font-family: var(--mtrl-sys-typescale-body-medium-font);
  font-size: var(--mtrl-sys-typescale-body-medium-font-size);
  line-height: var(--mtrl-sys-typescale-body-medium-line-height);
  letter-spacing: var(--mtrl-sys-typescale-body-medium-letter-spacing);
  font-weight: var(--mtrl-sys-typescale-body-medium-font-weight);
}
```

## Measurements

From `_text-field.scss` in material, which names no M3 token for them, and measured in a browser
with 3.21.1; the connected fields, with 3.22.0.

| Attribute | Value | Source |
|-----------|-------|--------|
| Field height | 56dp | `.mtrl-text-field__input { height }` |
| Field height, compact | 40dp | `--density-compact` (`--mtrl-density: -4`) |
| Container corner | 16dp | `f.get-shape('large')` |
| Connected fields | 4dp corners where two meet, 2dp apart | the `-group` rules |
| Container corner, `baseline` | 4dp, top only | the `--baseline` appearance |
| Input padding | 24dp above, 16dp each side, 8dp below, the outlined border included | the `--filled` and `--outlined` input rules |
| Input padding, `baseline` | 24dp above, 12dp each side, 7dp below and its 1dp line | the `--baseline` appearance |
| Icon | 24dp | the leading and trailing icon rules |
| Input padding beside an icon | 52dp | the `--with-leading-icon` and `--with-trailing-icon` input rules |
| Input padding beside an affix | 16dp, plus the affix width and 2dp (the width is 32dp until measured) | `--with-prefix` and `--with-suffix`, `beside-affix` |
| Active indicator, `baseline` only | 1dp at rest, 2dp focused | the input's `border-bottom` and `.mtrl-text-field__field::before` |
| Input type | Body Large | `m.typography('body-large')` |
| Supporting text type | Label Small; Body Small in `baseline` | `m.typography('label-small')` |
| Supporting text row | 2dp above, 16dp each side; 4dp and 12dp in `baseline` | `.mtrl-text-field__supporting { padding }` |
| Multiline height | Starts at 56dp (40dp compact) and grows with the content | the `--multiline` input rule |
| Width, unsized | 280dp | Compose `TextFieldDefaults.MinWidth` |
