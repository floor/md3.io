---
created: 2026-11-30
updated: 2026-12-19
status: draft
lead: A frame for a screen: layouts by width, panes and regions.
---

# Scaffold

The scaffold is a frame for a screen, or for any part of one. It always has a pane, the content; everything else is
optional: a second pane beside the first, bars at the top and bottom, rails at the sides. It arranges them by the space
it is given, following its own box and not the window, so a whole app's page can be one, and so can a card, a dialog's
content or a phone-sized preview.

The scaffold ships in `material` (from 3.17.0 onward, including 3.20.1). It is opt-in: nothing in `material`, `material/styles` or `material/elements`
includes it, so each use imports its own entry and its own stylesheet.

## Use it

```typescript
import createScaffold from 'material/components/scaffold';
import 'material/styles/base';
import 'material/styles/scaffold';

const list = document.createElement('div');
list.textContent = 'Messages';
const detail = document.createElement('article');
detail.textContent = 'The message';

const scaffold = createScaffold({
  layout: 'list-detail',
  panes: { list, detail },
  labels: { list: 'Messages', detail: 'Message' },
});
document.body.append(scaffold.element);
```

The scaffold fills the height of the box it is in, so give that box one: `height: 100dvh` on the page's root, for
example. Each pane scrolls on its own.

## A small one

A scaffold in a box of 360 by 420px: the bars keep their places and the list between them scrolls.

```html
<div class="preview">
  <m-scaffold layout="single-pane" main-label="Inbox">
    <m-app-bar slot="top" headline="Inbox" no-scroll></m-app-bar>
    <m-list slot="main" aria-label="Mail" selection="none">
      <m-list-item headline="Ada Vale" supporting-text="Lunch on Friday?"></m-list-item>
      <m-list-item headline="Sam Holt" supporting-text="The train tickets"></m-list-item>
    </m-list>
    <m-navigation-bar slot="bottom" value="mail">
      <m-navigation-bar-item value="mail" icon="…">Mail</m-navigation-bar-item>
      <m-navigation-bar-item value="chat" icon="…">Chat</m-navigation-bar-item>
    </m-navigation-bar>
  </m-scaffold>
</div>
```

```css
.preview {
  width: 360px;
  height: 420px;
  overflow: hidden;
}
```

A single pane has no role and no name unless `main-label` gives one. For content that goes edge to edge, set
`--mtrl-scaffold-margin-leading` and `--mtrl-scaffold-margin-trailing` to `0px` on the element.

## Layouts

| Layout | Panes | On a wide frame |
|--------|-------|-----------------|
| `list-detail` (default) | `list`, `detail` | The list is the fixed pane, at the leading side |
| `supporting-pane` | `main`, `supporting` | The supporting pane is the fixed pane, at the trailing side |
| `split-pane` | `primary`, `secondary` | Two flexible panes, from 600px |
| `feed` | `feed` | One pane at every width, named "Feed" |
| `single-pane` | `main` | One pane at every width, with no name of its own |

The default is `list-detail`, which keeps a place for both its panes: for one pane, say `single-pane`.

`supportingPosition: 'leading'` (`supporting-position="leading"` on the element) puts the supporting pane first,
on screen and in the document. `setSupportingPosition(side)` moves it later, in `supporting-pane` only.

## By width

The scaffold measures its own width, not the window's, so one inside a dialog or a split view follows its box. The
widths are M3's window size classes, read on [m3.material.io](https://m3.material.io/foundations/layout/breakpoints/overview)
on 2026-12-22.

| Width | Size class | Margins | Panes |
|-------|------------|---------|-------|
| under 600px | `compact` | 16px | The selected one; the side regions are hidden |
| from 600px | `medium` | 24px | The selected one |
| from 840px | `expanded` | 24px | Two: the fixed one is 360px |
| from 1200px | `large` (`extra-large` from 1600px) | 24px | Two: the fixed one is 412px |

Two options change when and how two panes show, in whole pixels: `twoPaneMinWidth` (`two-pane-min-width`) is the width
from which they may, in place of 840px, and `fixedPaneWidth` (`fixed-pane-width`) is the fixed pane's. This one has both
panes in a box of 600px:

```html
<m-scaffold two-pane-min-width="600" fixed-pane-width="200" list-label="Messages" detail-label="Message">
  <div slot="list">Messages</div>
  <article slot="detail">The message</article>
</m-scaffold>
```

The panes are 24px apart. A second pane shows only when the other keeps at least 320px: a rail that takes too much
leaves the selected pane alone. `getSize()` and `getVisible()` answer for now; `sizechange` tells of a new size
class.

### In your own styles

The frame, its pane area and every pane are named containers: `mtrl-scaffold-frame`, `mtrl-scaffold-panes` and
`mtrl-scaffold-pane`. The `breakpoint` mixin queries the pane by default, so a card grid two 400px panes share lays out
as compact in each:

```scss
@use 'material/src/styles/abstract/mixins' as m;

.card-grid {
  display: grid;
  grid-template-columns: 1fr;

  @include m.breakpoint(medium) {
    grid-template-columns: repeat(2, 1fr);
  }
}
```

`$of: frame` queries the whole frame, and `$of: viewport` the window, for a page with no scaffold. Since 3.23.0 the
responsive utility classes use these widths too: `md`, `lg` and `xl` moved from 960, 1280 and 1920px to 840, 1200 and
1600px. material's upgrade notes show how to keep the old ones for the utilities only.

## Show a pane

When one pane fits, the selected one shows. `show(pane)` asks first, through `panerequest`, then selects the pane
and reports it with `panechange`; it answers whether the pane changed. `dismiss()` shows the layout's first pane
the same way: a back button calls it. Prevent the request to keep the pane, while a draft is unsaved for instance.

```typescript continued
let unsaved = false;
scaffold.on('panerequest', (request) => {
  if (unsaved) request.preventDefault();
});
scaffold.on('panechange', ({ pane, visible }) => {
  console.log(pane, visible);
});

scaffold.show('detail');
scaffold.dismiss();
```

An empty pane is never shown, nor one the layout does not have. `setPane(pane)` writes the selection with no
request and no event, for a value the app already decided, such as the address.

When the pane that holds focus goes, focus moves to the pane now selected. Nothing else moves it.

## Your own layout

A layout is data. `defineLayout()` takes two panes in reading order, one fixed and one flexible, and checks them.
The pane names become the slots, and `show()` takes them:

```typescript
import { createScaffold, defineLayout } from 'material/components/scaffold';

const inbox = document.createElement('nav');
const message = document.createElement('article');

const layout = defineLayout({
  panes: [
    { name: 'inbox', width: 248, label: 'Inbox', adapt: 'hide' },
    { name: 'message', width: 'flex', label: 'Message' },
  ],
  home: 'inbox',
  shows: { two: 'medium' },
});

const scaffold = createScaffold({ layout, panes: { inbox, message } });
document.body.append(scaffold.element);
scaffold.show('message');
```

The [Overview](/core/layout/scaffold/#property-custom) shows this layout live, in a box you can resize.

- **`width`**: the fixed pane's width in whole pixels, or `'fixed'` for M3's 360px, 412px from 1200px. The other pane is
  `'flex'` and takes the rest.
- **`shows.two`**: the frame width from which both panes may show, a size class or whole pixels. They show once the
  flexible pane also keeps 320px beside the fixed one and the 24px between them.
- **`home`**: the pane shown when one fits, and where `dismiss()` returns.
- **`adapt`**: `'hide'` hides the pane when it is not selected; `'reflow'` keeps it above or below the selected one.

On the element, `layout` takes a preset's name or the JSON `serializeLayout(layout)` writes; the `layout` property and
every framework's `Scaffold` take the definition itself. On the server, `renderScaffold({ layout }, children)` draws it at
first paint.

## Regions

`top`, `bottom`, `leading` and `trailing` hold bars and rails: options in the factory, slots on the element. An
app bar in `top` stands above the panes, not over them. `leading` and `trailing` are hidden under 600px, where a
navigation bar goes in `bottom` instead. Automatic switching is off by default: opt in on `<m-scaffold>` with the
`navigation="auto"` attribute (property `navigation = 'auto'`) to swap between a slotted `bottom` navigation bar and
a `leading` navigation rail across breakpoints while keeping selection and focus in sync, or use the opt-in
`createAdaptiveNavigation` helper from `material/components/scaffold/navigation` with `createScaffold`.

```typescript continued
const toolbar = document.createElement('div');
toolbar.textContent = 'Inbox';

scaffold.setRegion('top', toolbar);
scaffold.setRegion('top', null);
```

## Nesting

A pane can hold a scaffold of its own. The inner one measures its pane, not the window: here the thread's details show
from 520px of the mail pane, whatever the frame does around it.

The [Overview](/core/layout/scaffold/#property-nested) shows it live.

The container names are the same at every depth, so a `breakpoint` rule inside the inner scaffold queries the inner pane.
The inner scaffold takes no safe areas or outer margins the outer one already applied. Listen on each scaffold's own
element: the framework adapters ignore events that come from a nested one.

## The web component

The web component is `<m-scaffold>`. Its entry registers it, and its stylesheet has an entry of its own:

```typescript
import 'material/elements/css/scaffold';
import { defineScaffold } from 'material/components/scaffold/element';

defineScaffold();
```

```html
<m-scaffold layout="list-detail" list-label="Messages" detail-label="Message">
  <m-app-bar slot="top" headline="Inbox"></m-app-bar>
  <div slot="list">Messages</div>
  <article slot="detail">The message</article>
</m-scaffold>
```

## In a framework

Each framework has an entry of its own, which brings the element's stylesheet. Panes and regions are slots;
`defaultPane` sets the first pane. A ref to the element has `show()` and `dismiss()`. An app that keeps the pane in
its state binds `pane`, and in `panerequest` prevents the request and sets its state.

```tsx react
import { useRef } from 'react';
import { Scaffold } from 'material/react/scaffold';
import type { ScaffoldElement } from 'material/components/scaffold/element';

export function Mail() {
  const scaffold = useRef<ScaffoldElement>(null);
  return (
    <Scaffold
      ref={scaffold}
      layout="list-detail"
      defaultPane="list"
      list={<button onClick={() => scaffold.current?.show('detail')}>Budget review</button>}
      detail={<button onClick={() => scaffold.current?.dismiss()}>Back to the list</button>}
    />
  );
}
```

```vue
<script setup lang="ts">
import { MScaffold } from 'material/vue/scaffold';
</script>

<template>
  <MScaffold layout="list-detail" default-pane="list">
    <template #list>Messages</template>
    <template #detail>The message</template>
  </MScaffold>
</template>
```

```svelte
<script lang="ts">
  import Scaffold from 'material/svelte/scaffold';
</script>

<Scaffold layout="list-detail" defaultPane="list">
  {#snippet list()}Messages{/snippet}
  {#snippet detail()}The message{/snippet}
</Scaffold>
```

```tsx solid
import { Scaffold } from 'material/solid/scaffold';

export const Mail = () => (
  <Scaffold
    layout="list-detail"
    defaultPane="list"
    list={<p>Messages</p>}
    detail={<article>The message</article>}
  />
);
```

## On the server

`material/components/scaffold/server` renders the element with its declarative shadow root and its stylesheet
inline, so it has its layout before any script. The element keeps that tree as it upgrades: the panes' scroll,
the focus and typed text stay.

```typescript
import { renderScaffold } from 'material/components/scaffold/server';

const html = renderScaffold(
  { layout: 'list-detail', 'list-label': 'Messages', 'detail-label': 'Message' },
  '<div slot="list">Messages</div><article slot="detail">The message</article>',
);
```

With a framework's server rendering, import that entry in the server process as well as the framework's bridge
([Server rendering](server-rendering.md)). The second argument goes through your
[markup policy](markup.md); without one it is written as it is, so escape what users wrote.

## Custom widths before upgrade

Before a hand-written `<m-scaffold>` upgrades, the stock stylesheet uses its default
breakpoints. For custom widths on first paint, load the published
`material/styles/scaffold` and `material/elements/preupgrade.css` stylesheets.
Place the container rule after both, in the page head or in a linked stylesheet.

This list-detail layout uses `two-pane-min-width="780"`, `fixed-pane-width="340"`
and `navigation="auto"`. The list and detail panes sit side by side from 780 px.
Between 780 and 839 px, the bottom navigation bar stays visible and the leading
rail stays hidden. The rules change the pane grid and navigation together.

```css
@container mtrl-preupgrade-scaffold (780px <= width < 840px) {
  m-scaffold[layout="list-detail"][two-pane-min-width="780"][fixed-pane-width="340"]:not(:defined) > [slot="list"] {
    display: block;
    flex: 0 0 340px;
    margin-inline: var(--mtrl-scaffold-margin-start) 24px;
    grid-column: 2;
    inline-size: 340px;
  }

  m-scaffold[layout="list-detail"][two-pane-min-width="780"][fixed-pane-width="340"]:not(:defined) > [slot="detail"] {
    display: block;
    flex: 1 1 0;
    margin-inline: 0 var(--mtrl-scaffold-margin-end);
    grid-column: 3;
  }

  m-scaffold[layout="list-detail"][two-pane-min-width="780"][fixed-pane-width="340"][navigation="auto"]:not(:defined) > [slot="leading"] {
    display: none;
  }

  m-scaffold[layout="list-detail"][two-pane-min-width="780"][fixed-pane-width="340"][navigation="auto"]:not(:defined) > [slot="bottom"] {
    display: block;
  }
}
```

The query follows the scaffold's container width. Its margins and grid columns
respect the inherited CSS direction. Use literal lengths in the query and match
the attribute values exactly, including their spelling. To adapt this example,
add rules for each width band where the pane count, pane width or navigation mode
differs from the stock styles. Use `:not([fixed-pane-width])` to match markup
that omits that attribute.

These rules stop applying when the element is defined, and the scaffold resumes
its normal layout. Other layouts need their own rules. The stock pre-upgrade rail
height and split-pane bottom-bar position can still differ after upgrade.

## Configuration

| Option | Attribute | Type | Default |
|--------|-----------|------|---------|
| `layout` | `layout` | `list-detail`, `supporting-pane`, `feed`, `single-pane` | `list-detail` |
| `twoPaneMinWidth` | `two-pane-min-width` | Whole pixels, from 1 to 10000 | 840 |
| `fixedPaneWidth` | `fixed-pane-width` | Whole pixels, from 1 to 10000 | 360, or 412 from 1200px |
| `pane` | `pane` | A pane of the layout | The layout's first pane |
| `supportingPosition` | `supporting-position` | `leading`, `trailing` | `trailing` |
| `labels` | `list-label`, `detail-label`, `main-label`, `supporting-label`, `feed-label` | string | The pane's name |
| `panes` | slots `list`, `detail`, `main`, `supporting`, `feed` | `HTMLElement` each | |
| `top`, `bottom`, `leading`, `trailing` | slots of the same names | `HTMLElement` | |
| `container` | | `HTMLElement` the scaffold is appended to | |

## Accessibility

### Landmarks and names

Each pane is a `group` with a name for assistive technology: its own ("List", "Detail") unless `labels` gives one. A
single pane is neither, unless `labels` names it. A custom layout's panes take the `label` its definition gives.
Give the names your users know. The document's order is the order on screen, in every layout and at every width.

The scaffold adds no landmarks of its own: the app's bars, rails and content keep the roles they have. Give the page
one `main` for its content, and its navigation the `navigation` role.

### Focus when a pane hides

When the pane that holds focus is no longer shown, because the width changed or another pane was selected, focus moves
to the pane now selected. Nothing else moves focus: showing a second pane, or `setPane()`, leaves it where it is.

### The drag handle

With `resizable`, a handle stands between the two panes. It is a `separator`, reached with Tab, named "Resize List pane"
(after the pane it sizes) unless `handleLabel` gives a name, and it reports the pane's width as its value, with the
smallest and largest it can take.

| Key | Action |
|-----|--------|
| Left and Right arrows | Move the handle by 24px |
| Shift and an arrow | Move it by 48px |
| Home, End | The smallest or largest width |
| Enter | Close the fixed pane, and open it again at the width it had; in `split-pane`, go between the centre and the last width |

The flexible pane keeps at least 320px, so its content reflows instead of being cut (WCAG 1.4.10).

### Reduced motion

A pane that comes in after the selected pane changed slides in from the trailing side. With reduced motion asked for,
panes and their bars change at once, with no slide.
