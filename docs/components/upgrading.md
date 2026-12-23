---
created: 2026-11-30
updated: 2026-12-23
status: published
lead: What changes from one release to the next, latest first, and how to keep the former look.
---

<!-- From material's CHANGELOG.md (each release's Changed and Deprecated entries) and MIGRATING.md, read 2026-12-23. -->

# Upgrading

What changes when an app moves to a newer `material` 3.x, latest release first, and how to keep the former look
where a default changed. Each release's changelog has the full list.

## To 3.22

- **Select** takes the text field's variants, and its default is Expressive filled. `variant: 'baseline'` keeps the
  former filled look.
- **Dialog** and **side sheet** close buttons are the standard icon button, with its ripple.
- **Tooltip**: a rich tooltip's actions are text buttons, links included.

The [3.22 changelog](https://github.com/floor/material/blob/v3.22.0/CHANGELOG.md) lists the rest.

## To 3.21

- **Deprecated:** the default class prefix `mtrl-` and token prefix `--mtrl-*` become `m-` in 4.0. Moving to the `m-`
  prefix now saves a change later.

## To 3.20

- **Chips** and **text fields** take M3 Expressive's defaults: text fields have 16px corners, no indicator, and the
  outlined label sits inside without a notch. The [3.16 compatibility files](#keep-the-316-look-for-now) keep the
  former look.
- **Menu**: a menu beside its open submenu takes the 8dp small corner, not 16dp.
  `--mtrl-compat-menu-inactive-radius` keeps the former corner.
- **Type**: the default font stacks put Google Sans and Google Sans Text first, with Roboto after them. No font ships
  with `material`: load the one you use.

## To 3.19

- **Select**: its popup uses the Expressive menu surface. `popupSurface: 'baseline'` keeps M3's select look.

## To 3.18

- **Themes**: the ten custom colour themes (autumn, brownbeige, desert, forest, ocean, sageivory, spring, summer,
  sunset, tealcaramel) are removed, as they are not part of M3. Copy a theme's CSS from `material` 3.17.4 for the
  exact colours, or generate one close to it from its seed with `material/theme`. [MIGRATING.md](https://github.com/floor/material/blob/main/MIGRATING.md#upgrading-to-3180) has the
  seed of each.

## From 3.16 to 3.17

What changes when an app moves from 3.16 to 3.17, and how to keep the 3.16 look of one component, one section or the
whole page. No option or export of 3.16 is removed. The compatibility files (`material/compat/3.16`,
`material/compat/3.16-elements`, and `material/compat/3.16.css`) ship in `material` from 3.17.0 onward.

### Keep the 3.16 look for now

One switch restores most of the earlier appearance: import the two compatibility files and set the attribute on
the page, or on one section. An option given to a component wins over the switch.

For the factories:

```typescript
import 'material/compat/3.16.css';
import 'material/compat/3.16';
```

For the web components and the React, Vue, Svelte and Solid components, the second import is another file, and it
comes before the elements are defined, or rendered on the server:

```typescript
import 'material/compat/3.16.css';
import 'material/compat/3.16-elements';
```

Then the attribute:

```html
<html data-material-compat="3.16">
```

It does not restore the drawer's section header as the section's one control ([Navigation drawer](#navigation-drawer)).
On an element, `caret="false"` and `compact-close="false"` choose the 3.17 look inside it, and `ripple` does on a card. Remove it once each
component below looks right to you.

### Changed defaults

| Component | In 3.17 | To keep 3.16: option | Attribute |
|-----------|---------|----------------------|-----------|
| App bars | Edge icon buttons of 48dp, 4dp from the edge; medium and large titles 16dp from the edge | `insetLayout: 'wide'` | `inset-layout="wide"` |
| Cards, clickable | A press ripples | `ripple: false` | `no-ripple` |
| Lists, segmented | Rows have 10dp above and below | `rowSpacing: 'lines'` | `row-spacing="lines"` |
| Lists, segmented | Unselected rows are on `surface` | `tone: 'surface-container'` | `tone="surface-container"` |
| Select | The list is on `surface-container`, with 4dp corners | `popupSurface: 'expressive'` | `popup-surface="expressive"` |
| Snackbar | The close button is 48dp, 12dp on either side of its icon | `compactClose: true` | `compact-close` |
| Split buttons | The closed chevron is offset optically, mirrored in right-to-left | `chevronAlignment: 'center'` | `chevron-alignment="center"` |
| Time pickers | The dial moves with the fast spatial spring | `dialSpring: 'default-spatial'` | `dial-spring="default-spatial"` |
| Tooltips | No caret, 4dp from its anchor | `caret: true` (a 16 × 8dp caret, 8dp from its anchor) | `caret` |

Two components change through custom properties:

| Component | In 3.17 | To keep 3.16 |
|-----------|---------|--------------|
| Tabs | The container is `surface`, the label has the title small line height | `--mtrl-tabs-container-color: transparent` and `--mtrl-tabs-label-line-height: 1.2` |
| Navigation drawer | The selected label has weight 500 | `--mtrl-drawer-selected-label-weight: 700` |

The options, on each factory:

```typescript
import {
  createAppBar, createCard, createList, createSelect, createSnackbar,
  createSplitButton, createTimePicker, createTooltip,
} from 'material';

const appBar = createAppBar({ title: 'Inbox', insetLayout: 'wide' });
const card = createCard({ clickable: true, ripple: false });
const list = createList({
  variant: 'segmented',
  items: [{ id: 'inbox', headline: 'Inbox' }],
  rowSpacing: 'lines',
  tone: 'surface-container',
});
const select = createSelect({
  label: 'Size',
  options: [{ id: 's', text: 'Small' }],
  popupSurface: 'expressive',
});
const snackbar = createSnackbar({ message: 'Archived', compactClose: true });
const splitButton = createSplitButton({ text: 'Send', chevronAlignment: 'center' });
const timePicker = createTimePicker({ dialSpring: 'default-spatial' });
const tooltip = createTooltip({ text: 'Archive', target: card.element, caret: true });
```

### Navigation drawer

A section's header is a label, and its chevron is a button of its own with its own tab stop. The header with no
destination opens and closes its section on a click or a tap; the keyboard uses the chevron. A section with
`selectable: true` or an `href` is a destination, its chevron beside it.

Rows under a header without an icon line up with the top-level rows: `--mtrl-drawer-section-child-indent: 12px`
indents them.

An app that needs the whole row to be the keyboard's control, as in 3.16, stays on 3.16: no option restores it.

### Deprecated

The dialog's `large` size is deprecated and leaves in 4.0. `medium` has the same 560px cap.

The `mtrl-` class and token prefix is deprecated from 3.21 and becomes `m-` in 4.0. A page can
opt in now: [Stylesheets](stylesheets.md#the-m--prefix) has the imports and `setPrefix("m")`.

### New in 3.17

- [Scaffold](scaffold.md): `<m-scaffold>` and `createScaffold`, a page's frame.
- [App bars](app-bar.md): `scrollTarget` on `createAppBar()`, as `scroll-target` on the element.
- [Tabs](tabs.md): `scrollable="false"` on `<m-tabs>`, for fixed tabs.
- [Carousel](carousel.md): `addSlides(slides, index?)`, several slides with one layout.
- [Chips](chips.md): `selectable: false` on an input chip keeps its action and removal, without a selection.

### Check your app

1. Install `material` (`npm install material`) and build: the types name every option above.
2. Look at each screen with a component of the tables, in light and dark.
3. If a press on a card, a tooltip or a list row looks wrong to your users, set that option, or the switch on that
   section, and come back to it later.
