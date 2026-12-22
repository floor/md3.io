---
created: 2026-11-30
updated: 2026-12-22
status: draft
lead: A frame for a screen: layouts by width, panes and regions.
---

# Scaffold

The scaffold is a frame for a screen, or for any part of one. It always has a pane, the content; everything else is
optional: a second pane beside the first, bars at the top and bottom, rails at the sides. It arranges them by the space
it is given, following its own box and not the window, so a whole app's page can be one, and so can a card, a dialog's
content or a phone-sized preview.

The scaffold ships in `material` from 3.17.0; this page follows 3.23.0. It is opt-in: nothing in `material`,
`material/styles` or `material/elements` includes it, so each use imports its own entry and its own stylesheet.

| Since | What came |
|-------|-----------|
| 3.17.0 | The scaffold, its four layouts, server rendering and the framework adapters |
| 3.18.0 | `split-pane`, the drag handle, `reflow`, the extra pane, pane bars, the top and bottom rails, `margins`, safe areas and rulers, `navigation="auto"` |
| 3.23.0 | Layouts as data and layouts of your own, nesting, M3's widths for `large` and `extra-large` |

## Use it

A mail app: material's list of messages in one pane, the message chosen in the other.

```typescript
import createScaffold from 'material/components/scaffold';
import { createList } from 'material/components/list';
import 'material/styles/base';
import 'material/styles/list';
import 'material/styles/scaffold';

const messages = [
  { id: 'ada', headline: 'Ada Vale', supportingText: 'Lunch on Friday?', body: 'The new place by the river keeps a table until noon.' },
  { id: 'sam', headline: 'Sam Holt', supportingText: 'The train tickets', body: 'Booked: the 8:15 on Friday, coach C.' },
];

const list = createList({
  ariaLabel: 'Messages',
  trackSelection: true,
  multiSelect: false,
  items: messages.map(({ id, headline, supportingText }) => ({ id, headline, supportingText })),
});
const detail = document.createElement('article');

const scaffold = createScaffold({
  layout: 'list-detail',
  panes: { list: list.element, detail },
  labels: { list: 'Messages', detail: 'Message' },
});
document.body.append(scaffold.element);

list.on('select', ({ item }) => {
  const message = messages.find(({ id }) => id === item.id);
  detail.textContent = message?.body ?? '';
  scaffold.show('detail');
});
```

The scaffold fills the height of the box it is in, so give that box one: `height: 100dvh` on the page's root, for
example. Each pane scrolls on its own. Where both panes fit, the message opens beside the list; where one does, it
takes the list's place, and `scaffold.dismiss()` brings the list back (see [Show a pane](#show-a-pane)).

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
| `list-detail` (default) | `list`, `detail` | The list is the fixed pane, at the leading side, from 840px |
| `supporting-pane` | `main`, `supporting` | The supporting pane is the fixed pane, at the trailing side, from 840px |
| `split-pane` | `primary`, `secondary` | Two flexible panes, from 600px |
| `feed` | `feed` | One pane at every width, named "Feed" |
| `single-pane` | `main` | One pane at every width, with no name of its own |

The default is `list-detail`, which keeps a place for both its panes: for one pane, say `single-pane`. When one pane
fits, the layout's home pane shows: `list`, `main`, `primary` or `feed`.

Each layout is also data, exported under its own name: `listDetail`, `supportingPane`, `splitPane`, `feed` and
`singlePane`. The name and the value do the same in every API:

```typescript continued
import { splitPane } from 'material/components/scaffold';

const primary = document.createElement('section');
const secondary = document.createElement('section');

createScaffold({ layout: splitPane, panes: { primary, secondary }, container: document.body });
```

`supportingPosition: 'leading'` (`supporting-position="leading"` on the element) puts the supporting pane first,
on screen and in the document. `setSupportingPosition(side)` moves it later, in `supporting-pane` only; the panes keep
their content, their scroll and the focus inside them.

## By width

The scaffold measures its own width, not the window's, so one inside a dialog or a split view follows its box. The
widths are M3's window size classes, read on [m3.material.io](https://m3.material.io/foundations/layout/breakpoints/overview)
on 2026-12-22.

| Width | Size class | Margins | Panes |
|-------|------------|---------|-------|
| under 600px | `compact` | 16px | The selected one; the side regions are hidden |
| from 600px | `medium` | 24px | The selected one; two in `split-pane` |
| from 840px | `expanded` | 24px | Two: the fixed one is 360px |
| from 1200px | `large` | 24px | Two: the fixed one is 412px |
| from 1600px | `extra-large` | 24px | Two, and the [extra pane](#the-extra-pane) when it is asked for and fits |

Two options change when and how two panes show in a preset, in whole pixels: `twoPaneMinWidth`
(`two-pane-min-width`) is the width from which they may, in place of 840px, and `fixedPaneWidth`
(`fixed-pane-width`) is the fixed pane's. This one has both panes in a box of 600px:

```html
<m-scaffold two-pane-min-width="600" fixed-pane-width="200" list-label="Messages" detail-label="Message">
  <div slot="list">Messages</div>
  <article slot="detail">The message</article>
</m-scaffold>
```

The panes are 24px apart. A second pane shows only when the other keeps at least 320px: a rail that takes too much
leaves the selected pane alone.

What the scaffold shows now is yours to read, after it is on the page: `getSize()`, `getVisible()` and `getPane()` on
the factory, the `size`, `visible` and `pane` properties on the element. `sizechange` tells of a new size class.
Render the same markup at every width and let the stylesheet choose: a render that branches on the size class
paints twice.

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

.banner {
  @include m.breakpoint(expanded, $of: frame) {
    display: flex;
  }
}
```

`$of: frame` queries the whole frame, `$of: panes` the pane area, and `$of: viewport` the window, for a page with no
scaffold. The container forms take the five size classes only. Since 3.23.0 the responsive utility classes use these
widths too: `md`, `lg` and `xl` moved from 960, 1280 and 1920px to 840, 1200 and 1600px. material's upgrade notes show
how to keep the old ones for the utilities only.

## Show a pane

When one pane fits, the selected one shows. `show(pane)` asks first, through `panerequest`, then selects the pane
and reports it with `panechange`; it answers whether the pane changed. `dismiss()` shows the layout's home pane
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
request and no event, for a value the app already decided, such as the address. On the element, the `pane` property
and attribute do the same, and the events are DOM events: `panerequest` is cancelable with `preventDefault()`, and
each event's `detail` holds what the factory's handler receives.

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

- **`name`**: lowercase, and not a region's or a pane bar's name. It is the pane's slot.
- **`width`**: the fixed pane's width in whole pixels, or `'fixed'` for M3's 360px, 412px from 1200px. The other pane is
  `'flex'` and takes the rest.
- **`label`**: the pane's name for assistive technology, unless `labels` gives another.
- **`adapt`**: `'hide'` hides the pane when it is not selected; `'reflow'` keeps it above or below the selected one.
  Without it, the pane follows the scaffold's [`reflow`](#reflow).
- **`home`**: the pane shown when one fits, and where `dismiss()` returns. The first pane by default.
- **`shows.two`**: the frame width from which both panes may show, a size class or whole pixels. They show once the
  flexible pane also keeps 320px beside the fixed one and the 24px between them.

`defineLayout()` throws on anything else: an unknown key, a third pane, two fixed or two flexible panes (for two
flexible ones, use `splitPane`), a `home` that is not a pane. On the element, `layout` takes a preset's name or the
JSON `serializeLayout(layout)` writes; the `layout` property and every framework's `Scaffold` take the definition
itself. Changing the layout keeps the selected pane when the new one has it, and its home otherwise.

In TypeScript, `ScaffoldElement<typeof layout.home>` from `material/components/scaffold/element` types an element
with your panes: its `visible`, its `show()` and its events use their names.

## Regions

`top`, `bottom`, `leading` and `trailing` hold bars and rails: options in the factory, slots on the element. An
app bar in `top` stands above the panes, not over them. `leading` and `trailing` are hidden under 600px, where a
navigation bar goes in `bottom` instead.

`top-rail` and `bottom-rail` (`topRail` and `bottomRail` in the factory) are strips between the bars and the panes,
for a toolbar, a chat input or a FAB that acts on the content. They are empty unless you fill them.

```typescript continued
const toolbar = document.createElement('div');
toolbar.textContent = 'Inbox';

scaffold.setRegion('top', toolbar);
scaffold.setRegion('top', null);

const composer = document.createElement('form');
scaffold.setRegion('bottom-rail', composer);
```

The scaffold has no drawer: a modal navigation drawer or sheet floats over it. It hosts no snackbar either: place one
snackbar outside every scaffold.

## Pane bars

A pane can have a bar of its own, above or below it: tabs over the message, actions under the list. Its slot is the
pane's name and the edge, such as `detail-top` or `list-bottom`, for every layout's panes and your own.

```html
<m-scaffold layout="list-detail" pane-bars="detail-top">
  <m-app-bar slot="top" headline="Inbox"></m-app-bar>
  <div slot="list">Messages</div>
  <m-tabs slot="detail-top" aria-label="Message">
    <m-tab value="thread">Thread</m-tab>
    <m-tab value="files">Files</m-tab>
  </m-tabs>
  <article slot="detail">The message</article>
</m-scaffold>
```

`pane-bars` (`paneBars` in the factory) declares the rows, so the bar has its place before the element upgrades; a
declared row is kept even while it is empty. `align-pane-bars` (`alignPaneBars`) lines every pane up with the bars,
even when one pane has a bar and the other has not. In the factory, `setPaneBar(pane, edge, element)` fills a row and
`null` empties it:

```typescript continued
const tabs = document.createElement('div');
tabs.textContent = 'Thread · Files';
scaffold.setPaneBar('message', 'top', tabs);
```

## Reflow

By default a pane that no longer fits beside the selected one is hidden. With `reflow`, it stacks above or below it
instead, in reading order, and keeps its scroll and the focus inside it. A pane of your own layout follows its
`adapt`, whatever `reflow` says.

```html
<m-scaffold layout="supporting-pane" reflow main-label="Trip" supporting-label="Comments">
  <article slot="main">Three days in Lisbon</article>
  <aside slot="supporting">Comments</aside>
</m-scaffold>
```

## Resizing panes

`resizable` puts a drag handle in the 24px between two panes. Dragged, it sizes the fixed pane; in `split-pane`, the
primary pane. The flexible pane keeps at least 320px, and either pane of a split keeps 100px.

<!-- check-docs untriggered 'paneresize': only a drag, a key or a tap on the handle sizes a pane -->
```typescript
import { createScaffold } from 'material/components/scaffold';

const list = document.createElement('div');
const detail = document.createElement('article');

const scaffold = createScaffold({
  layout: 'list-detail',
  panes: { list, detail },
  resizable: true,
  snapAnchors: true,
  paneWidth: Number(localStorage.getItem('list-width')) || undefined,
  container: document.body,
});

scaffold.on('paneresize', ({ width, phase }) => {
  if (phase === 'commit') localStorage.setItem('list-width', String(width));
});
```

- **Collapse**: a fixed pane dragged under 180px closes, to 0. Enter, or a tap on the handle, closes it and opens it
  again at the width it had.
- **`snapAnchors`**: widths the handle settles on when released near one: `true` for 360, 412 and `'center'` (the
  window's middle), or a list of your own. A tap on the handle goes to the next one.
- **`resizeToggle`**: what toggles the size on the handle with a pointer: `'tap'` (the default), `'double-tap'` or
  `'long-press'`.
- **`resizeMode`**: `'persistent'` (the default) keeps the width when the frame narrows to one pane and widens again;
  `'temporary'` forgets it there.
- **`paneWidth`**: the width to start from, in whole pixels, `0` for a closed fixed pane. `getPaneWidth()` reads it,
  `null` at the layout's own width, and `setPaneWidth(width)` sets it, or returns to the layout's with `null`.

`paneresize` reports each change, at most once a frame while dragging (`phase: 'drag'`) and once when it settles
(`phase: 'commit'`), with the `width`, whether the pane is `collapsed`, the snap `anchor` it met and the `mode`. The
scaffold stores nothing: keep the width where your app keeps its settings, and give it back with `paneWidth`.

On the element, the same options are attributes: `resizable`, `snap-anchors` (present for the default anchors, or a
list such as `"320,480,center"`), `resize-toggle`, `resize-mode`, `pane-width` and `handle-label`.

## The extra pane

From 1600px, a third pane can stand at the trailing side for a standard side sheet: details, filters, a chat. It
shows when it is asked for and when it fits beside the two others, with the 320px the flexible pane keeps; narrower,
the scaffold goes back to two panes.

```html
<m-scaffold layout="list-detail" extra-open extra-width="400" extra-label="Details">
  <div slot="list">Messages</div>
  <article slot="detail">The message</article>
  <aside slot="extra">Details</aside>
</m-scaffold>
```

`extraOpen` (`extra-open`) asks for it, `extraWidth` (`extra-width`, 400px by default) sizes it and `extraLabel`
(`extra-label`, "Side sheet" by default) names it. `setExtraOpen(open)` opens or closes it later. When it shows,
`getVisible()` and `panechange` list it as `extra`.

## Navigation that adapts

M3 puts a navigation bar at the bottom of a compact window and a rail at the side of wider ones. With
`navigation="auto"` the element swaps a slotted `bottom` navigation bar and a `leading` navigation rail as its width
crosses the size classes, and keeps the selection, the badges and the focus:

| Size class | Navigation |
|------------|------------|
| `compact` | The bar |
| `medium` | The rail, or the bar when two panes show |
| `expanded` | The rail, collapsed |
| `large`, `extra-large` | The rail, expanded |

```html
<m-scaffold layout="list-detail" navigation="auto">
  <m-navigation-bar slot="bottom" value="mail">
    <m-navigation-bar-item value="mail" icon="…">Mail</m-navigation-bar-item>
    <m-navigation-bar-item value="chat" icon="…">Chat</m-navigation-bar-item>
  </m-navigation-bar>
  <m-navigation-rail slot="leading" value="mail">
    <m-navigation-rail-item value="mail" icon="…">Mail</m-navigation-rail-item>
    <m-navigation-rail-item value="chat" icon="…">Chat</m-navigation-rail-item>
  </m-navigation-rail>
  <div slot="list">Messages</div>
  <article slot="detail">The message</article>
</m-scaffold>
```

With the factory, `createAdaptiveNavigation` builds the bar and the rail from one list of destinations, on its own
entry so an app that does not use it carries neither:

```typescript continued
import { createAdaptiveNavigation } from 'material/components/scaffold/navigation';

const navigation = createAdaptiveNavigation(scaffold, {
  items: [
    { id: 'mail', label: 'Mail', icon: inboxIcon },
    { id: 'chat', label: 'Chat', icon: listIcon },
  ],
  active: 'mail',
  ariaLabel: 'Main',
  expandAt: 'large',
});
navigation.setBadge('chat', 3);
```

`expandAt` is where the rail expands: `'large'` (the default), `'extra-large'` or `'never'`. `getMode()` answers
`'bar'`, `'rail-collapsed'` or `'rail-expanded'`, `modechange` tells of a new one, and `select` of a destination
chosen. Keep the main navigation in the outermost scaffold.

## Margins, safe areas and rulers

`margins` sets the frame's side margins: `'standard'`, M3's 16px compact and 24px wider, or two steps of the library's
own, `'compact'` (8px and 16px) and `'wide'` (24px and 32px).

`safeAreas` (`safe-areas`) pads the frame by the device's safe areas, `env(safe-area-inset-*)`, for an app that draws
under a notch or a home indicator. `--mtrl-scaffold-safe-area-top`, `-bottom`, `-left` and `-right` override them.

The scaffold publishes its measures as CSS custom properties, for content that lines up with it, such as a title over
the panes that starts where the content does:

| Property | What it holds |
|----------|---------------|
| `--mtrl-scaffold-margin-start`, `--mtrl-scaffold-margin-end` | The side margins |
| `--mtrl-scaffold-spacer` | The space between panes, 24px |
| `--mtrl-scaffold-columns` | The frame's columns: 4, 8 or 12 |
| `--mtrl-scaffold-pane-columns` | The pane's columns, in each pane |
| `--mtrl-scaffold-content-gutter` | The gutter inside a pane, the spacer by default |
| `--mtrl-scaffold-size` | The size class |
| `--mtrl-scaffold-safe-top`, `-bottom`, `-left`, `-right` | The safe areas the frame applies |
| `--mtrl-scaffold-title-ruler` | Where a title lines up: the rail's edge plus the leading margin |

With `measureRulers` (`measure-rulers`), it also measures what CSS cannot know, after its first layout:
`--mtrl-scaffold-rail-edge`, `--mtrl-scaffold-bar-top`, `--mtrl-scaffold-bar-bottom`, `--mtrl-scaffold-safe-start`,
`--mtrl-scaffold-safe-end` and each pane's `--mtrl-scaffold-pane-width`. Give them a fallback for the first paint:

```css
.page-title {
  padding-inline-start: calc(var(--mtrl-scaffold-rail-edge, 0px) + var(--mtrl-scaffold-margin-start));
}
```

In script, `getRulers()` (the `rulers` property on the element) holds the same measures as numbers, and never makes
the browser lay out the page to read them.

## Nesting

A pane can hold a scaffold of its own, one level deep. The inner one measures its pane, not the window: a thread's
details can show from 520px of the mail pane, whatever the frame does around it.

The container names are the same at every depth, so a `breakpoint` rule inside the inner scaffold queries the inner pane.
The inner scaffold takes no safe areas or outer margins the outer one already applied, and it fills its pane, so the
inner panes scroll and the outer pane does not. Keep the main navigation in the outer scaffold, and use tabs in a pane
bar inside. Give each resizable scaffold its own `handleLabel`. Listen on each scaffold's own element: the framework
adapters ignore events that come from a nested one.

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

Every option is an attribute and a property of the same name in camel case (see the [API](#api)). The element writes
its own `size` attribute, so a page's CSS can follow it: `m-scaffold[size="compact"]`.

## In a framework

Each framework has an entry of its own, which brings the element's stylesheet. Panes and regions are slots;
`defaultPane` sets the first pane. A ref to the element has `show()` and `dismiss()`. An app that keeps the pane in
its state binds `pane`, and in `panerequest` prevents the request and sets its state. The events are props named
after them: `onPanechange`, `onPanerequest`, `onSizechange` and `onPaneresize` in React and Solid.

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

With a layout of your own, React and Solid take your pane names from `layout={layout}`. To type props apart from the
JSX, name the panes: `React.ComponentProps<typeof Scaffold<typeof layout.home>>`.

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

Each scaffold carries its stylesheet, about 30 KB, in its root. For a page with many, pass
`{ styles: 'link', cssBase: '/assets/material/elements/css' }` as the third argument and serve material's published
`elements/css` files there: each root links the same two sheets, `hosts/scaffold.css` and `scaffold.css`, and keeps
only its layout's own rules inline. A browser can paint the root before those sheets arrive, so keep the inline
default for a custom class prefix, or where the layout must stand with no request at all.

The server does not know the window, so render every region and pane, and let the stylesheet choose what shows at
first paint. A layout of your own goes in `layout` as its definition. With a framework's server rendering, import
that entry in the server process as well as the framework's bridge ([Server rendering](server-rendering.md)). The
second argument goes through your [markup policy](markup.md); without one it is written as it is, so escape what users
wrote.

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
height and split-pane bottom-bar position can still differ after upgrade. A scaffold that `renderScaffold` wrote
needs none of this: its root already holds its widths.

## API

### Options

The factory's option, the element's attribute; the element's property is the option's name.

| Option | Attribute | Type | Default |
|--------|-----------|------|---------|
| `layout` | `layout` | A preset's name, or a definition (the attribute: `serializeLayout`'s JSON) | `'list-detail'` |
| `pane` | `pane` | One of the layout's panes | The layout's home |
| `labels` | `<pane>-label`, such as `list-label` | The panes' names | Each pane's own; none for `single-pane` |
| `supportingPosition` | `supporting-position` | `'leading'`, `'trailing'` | `'trailing'` |
| `twoPaneMinWidth` | `two-pane-min-width` | Whole pixels, 1 to 10000 | 840; 600 in `split-pane` |
| `fixedPaneWidth` | `fixed-pane-width` | Whole pixels, 1 to 10000 | 360; 412 from 1200px |
| `reflow` | `reflow` | `boolean` | `false` |
| `resizable` | `resizable` | `boolean` | `false` |
| `resizeMode` | `resize-mode` | `'persistent'`, `'temporary'` | `'persistent'` |
| `paneWidth` | `pane-width` | Whole pixels, `0` for closed | The layout's width |
| `snapAnchors` | `snap-anchors` | `true`, or a list of pixels and `'center'` | None |
| `resizeToggle` | `resize-toggle` | `'tap'`, `'double-tap'`, `'long-press'` | `'tap'` |
| `handleLabel` | `handle-label` | `string` | "Resize List pane", after the pane it sizes |
| `extraOpen` | `extra-open` | `boolean` | `false` |
| `extraWidth` | `extra-width` | Whole pixels | 400 |
| `extraLabel` | `extra-label` | `string` | "Side sheet" |
| `paneBars` | `pane-bars` | Rows such as `'detail-top'` (the attribute: separated by spaces) | None |
| `alignPaneBars` | `align-pane-bars` | `boolean` | `false` |
| `margins` | `margins` | `'compact'`, `'standard'`, `'wide'` | `'standard'` |
| `safeAreas` | `safe-areas` | `boolean` | `false` |
| `measureRulers` | `measure-rulers` | `boolean` | `false` |
| | `navigation` | `'auto'` | Off |
| `panes` | slots of the panes' names | `HTMLElement` each | |
| `top`, `bottom`, `leading`, `trailing` | slots of the same names | `HTMLElement` | |
| `topRail`, `bottomRail` | slots `top-rail`, `bottom-rail` | `HTMLElement` | |
| | slots `<pane>-top`, `<pane>-bottom` | The pane bars | |
| `container` | | The `HTMLElement` the scaffold goes in | |

### Methods

| Factory | Element | What it does |
|---------|---------|--------------|
| `show(pane)` | `show(pane)` | Asks, then selects the pane; `true` when it changed |
| `dismiss()` | `dismiss()` | Asks, then selects the home pane |
| `setPane(pane)` | `pane = …` | Selects a pane, with no request and no event |
| `getPane()` | `pane` | The selected pane |
| `getVisible()` | `visible` | The panes on screen, in their order |
| `getSize()` | `size` | The size class |
| `getRulers()` | `rulers` | The measures, as numbers |
| `getPaneWidth()` | `getPaneWidth()` | The resized width, or `null` |
| `setPaneWidth(width)` | `setPaneWidth(width)` | Sets the resized width, or `null` for the layout's |
| `setRegion(region, element)` | slots | Fills a region, or empties it with `null` |
| `setPaneBar(pane, edge, element)` | slots | Fills a pane bar, or empties it with `null` |
| `setExtraOpen(open)` | `extraOpen = …` | Asks for the extra pane, or closes it |
| `setSupportingPosition(side)` | `supportingPosition = …` | Moves the supporting pane |
| `on(event, handler)`, `off(event, handler)` | `addEventListener` | Events |
| `destroy()` | removing the element | Stops observing and removes the scaffold |

### Events

| Event | Payload | When |
|-------|---------|------|
| `panerequest` | `pane`, `from`; cancelable | Before `show()` or `dismiss()` changes the pane |
| `panechange` | `pane`, `visible` | After the pane changed, or the panes on screen did |
| `sizechange` | `size` | After the size class changed |
| `paneresize` | `width`, `collapsed`, `anchor`, `mode`, `phase` | When the drag handle sizes a pane |

### Entries

| Entry | What it holds |
|-------|---------------|
| `material/components/scaffold` | `createScaffold` (also the default export), `defineLayout`, `serializeLayout`, the five presets, the types |
| `material/components/scaffold/element` | `defineScaffold`, the `ScaffoldElement` type |
| `material/components/scaffold/server` | `renderScaffold` |
| `material/components/scaffold/navigation` | `createAdaptiveNavigation` |
| `material/styles/scaffold` | The factory's stylesheet |
| `material/elements/css/scaffold` | The element's stylesheet |
| `material/react/scaffold`, `material/vue/scaffold`, `material/svelte/scaffold`, `material/solid/scaffold` | The framework components |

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
