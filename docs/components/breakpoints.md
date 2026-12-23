---
created: 2026-12-23
updated: 2026-12-23
status: draft
description: M3's five breakpoints in the material library, in Sass, in plain CSS and in script, and what the scaffold, its navigation and its margins do at each.
lead: Five widths, measured where the content is.
---

<!-- M3's rules on this page come from m3.material.io's breakpoints pages, read 2026-12-23 in the copy of the
     2026-12-17 revision: foundations/layout/breakpoints/{overview,compact,medium,expanded,large-extra-large}. -->

# Breakpoints

A breakpoint is a window width at which a layout changes. Material 3 has five, and they apply to the web as to
Android ([M3, breakpoints](https://m3.material.io/foundations/layout/breakpoints/overview)). M3 asks you to design for
breakpoints and not for devices, because the space changes while the app runs: a window is resized, a foldable
unfolds, a tablet rotates.

The [scaffold](scaffold.md) takes its breakpoint from these widths. It measures **its own box**, not the window. A scaffold in a dialog, a card or one pane of another scaffold takes the
breakpoint of the space it is given.

Version 3.23 completes the breakpoints: one Sass map with M3's five widths, for the stylesheets and the scaffold alike. What is marked **coming in 3.23** isn't in a released version yet.

## The five breakpoints

| Breakpoint | Width | Panes (M3) | Navigation (M3) | Margins | Spacer | Fixed pane |
|---|---|---|---|---|---|---|
| `compact` | under 600px | 1 | Navigation bar, or a modal expanded rail | 16px | — | — |
| `medium` | 600–839px | 1, or 2 for low-density content | A rail with one pane, a bar with two | 24px | 24px | — |
| `expanded` | 840–1199px | 1 or 2 (recommended) | A rail, collapsed or expanded | 24px | 24px | 360px |
| `large` | 1200–1599px | 1 or 2 (recommended) | A rail, collapsed or expanded | 24px | 24px | 412px |
| `extra-large` | 1600px and up | 1 to 3 | A rail; an expanded rail suits it best | 24px | 24px | 412px |

M3 gives the widths in dp; on the web they are CSS pixels. The margins, spacer and fixed pane come from
M3's [compact](https://m3.material.io/foundations/layout/breakpoints/compact),
[medium](https://m3.material.io/foundations/layout/breakpoints/medium),
[expanded](https://m3.material.io/foundations/layout/breakpoints/expanded) and
[large and extra-large](https://m3.material.io/foundations/layout/breakpoints/large-extra-large) pages. Each
breakpoint starts at its width: 600px is `medium`.

M3 also has height breakpoints, on Android only, and says layouts rarely need them. `material` has none.

## In your styles

### The widths in Sass

The widths are the `$breakpoints` map of the library's variables. Today it holds older names and widths: `xs` 0,
`sm` 600px, `md` 960px, `lg` 1280px and `xl` 1920px. Only `sm` is an M3 width. `breakpoint()` reads one:

```scss
@use 'material/src/styles/abstract/variables' as v;

.toolbar {
  // 960px
  min-width: v.breakpoint('md');
}
```

**Coming in 3.23:** the map takes the five M3 names and widths. The older names stay, as aliases of the M3 widths, so
`md` becomes 840px, `lg` 1200px and `xl` 1600px, and `breakpoint()` fails the build on a name that isn't there:

```scss
@use 'material/src/styles/abstract/variables' as v;

.toolbar {
  // 840px
  min-width: v.breakpoint('expanded');
}
```

The map has `!default`, so a build can set other widths. In 3.23, give all five, or all five legacy ones: the other
set follows, and a missing or empty width fails the build.

### Query the pane, not the window

**Coming in 3.23:** the `breakpoint()` mixin asks a question of a container. By default it asks the scaffold pane the rule sits in, so a
card list in a 400px pane of a wide window lays out as compact:

```scss
@use 'material/src/styles/abstract/mixins' as m;

.cards {
  display: grid;
  grid-template-columns: 1fr;

  @include m.breakpoint('medium') {
    grid-template-columns: repeat(2, 1fr);
  }
}
```

`$of` names what to measure:

| `$of` | Measures | Emits |
|---|---|---|
| `pane` (the default) | The scaffold pane around the rule | `@container mtrl-scaffold-pane (width >= …)` |
| `frame` | The whole scaffold | `@container mtrl-scaffold-frame (…)` |
| `panes` | The scaffold's pane area | `@container mtrl-scaffold-panes (…)` |
| a name | A container of your own with that `container-name` | `@container <name> (…)` |
| `viewport` | The window | `@media (width >= …)` |

With no scaffold pane above it, a pane query matches nothing and the base rule, the compact one, applies. The
container forms take only the five M3 names; the legacy names work with `viewport`.

Today, the mixins `breakpoint-up`, `breakpoint-down` and `breakpoint-between` query the window, by the map's names.
Up means at or above, down means below:

```scss
@use 'material/src/styles/abstract/mixins' as m;

.banner {
  // Below 960px
  @include m.breakpoint-down('md') { display: none; }
  // From 600px to 1279px
  @include m.breakpoint-between('sm', 'lg') { padding-inline: 24px; }
}
```

### In plain CSS

The scaffold sets `--mtrl-scaffold-size` to its breakpoint's name, for a rule that only needs to know it.

**Coming in 3.23:** the scaffold's containers are named `mtrl-scaffold-frame`, `mtrl-scaffold-panes` and
`mtrl-scaffold-pane`, so a stylesheet without Sass asks them directly:

```css
.cards { display: grid; grid-template-columns: 1fr; }

@container mtrl-scaffold-pane (width >= 600px) {
  .cards { grid-template-columns: repeat(2, 1fr); }
}
```


**Coming in 3.23:** `material/styles/breakpoints` sets `--mtrl-breakpoint-compact`, `-medium`, `-expanded`, `-large` and
`-extra-large` from the same map. They can't go in a query condition, but script and other rules can read them.

### Hide or show by breakpoint

The visibility utilities follow the window, with the map's names: `.mtrl-hide-sm-up`, `.mtrl-hide-md-down`,
`.mtrl-show-lg-up`, `.mtrl-show-xl-down`, and so on, at the map's widths.

```html
<nav class="mtrl-hide-md-up">Shown below 960px</nav>
```

**Coming in 3.23:** the same classes with the M3 names, `.mtrl-hide-expanded-up` and `.mtrl-show-medium-down`, and a pane form,
`.mtrl-pane-hide-expanded-up`, that follows the scaffold pane. Compact is the base, so "compact only" is
`medium-down`. The legacy classes stay, at the M3 widths.

## In script

A layout that changes by breakpoint is chosen by the stylesheet. Render the same markup at every width, on the server
and in the first client render, and let CSS choose what shows. A render that branches on the breakpoint paints once at
the server's guess and again at the real width, and a hydrating framework sees two different trees.

After the page is on screen, script can read the breakpoint to *do* something: load a heavier view, start a video,
send an analytics event.

### On a scaffold

`getSize()` returns the scaffold's breakpoint, and `sizechange` tells of the next one. The element has the `size`
property and attribute.

<!-- check-docs untriggered 'sizechange': it fires only when the scaffold crosses a breakpoint -->
```typescript
import createScaffold from 'material/components/scaffold';
import 'material/styles/base';
import 'material/styles/scaffold';

const list = document.createElement('nav');
const detail = document.createElement('article');
const scaffold = createScaffold({ layout: 'list-detail', panes: { list, detail }, container: document.body });

detail.dataset.size = scaffold.getSize();
scaffold.on('sizechange', ({ size }) => {
  detail.dataset.size = size;
});
```

### Anywhere else

**Coming in 3.23:** `observeSize()` from `material/core/breakpoints` reads the breakpoint of the window, or of any element as a
container, after mount: `get()` returns the name (or `null` before the first measure), `on('change', …)` tells of the
next one, and `destroy()` stops it. It does nothing on the server.

## The scaffold at each breakpoint

The [scaffold](scaffold.md#by-width) applies these rules itself, from its own width:

| Breakpoint | Panes it shows | Margins |
|---|---|---|
| `compact` | The selected pane; the side regions are hidden | 16px |
| `medium` | The selected pane; two in `split-pane` | 24px |
| `expanded` | Two; the fixed one is 360px | 24px |
| `large` | Two; the fixed one is 412px | 24px |
| `extra-large` | Two, and the [extra pane](scaffold.md#the-extra-pane) when it is asked for and fits | 24px |

`split-pane` keeps its spacer in the middle of the window, even with a rail, as M3 asks, and its drag handle can take
a pane to the full width. `twoPaneMinWidth` and `fixedPaneWidth` move the two-pane width and the fixed pane's width for
one layout. **Coming in 3.23:** `defineLayout()` sets when a layout of your own shows two or three panes, by
breakpoint name or in pixels.

## Navigation

M3's navigation by breakpoint is a bar at compact; at medium, a rail with one pane and a bar with two; from expanded, a
rail, collapsed or expanded. With `navigation="auto"` the scaffold swaps a slotted navigation bar and rail by these rules,
and expands the rail from `large`. The factory does the same with `createAdaptiveNavigation()`, whose `expandAt` is
`'large'`, `'extra-large'` or `'never'`. [Navigation that adapts](scaffold.md#navigation-that-adapts) has both.

## Dialogs and selection

M3 also swaps two kinds of component by breakpoint: a dialog is full-screen or basic at compact and basic from medium,
and a supplemental choice is a bottom sheet at compact and a menu from medium.

**Coming in 3.23:** `createAdaptiveDialog()` from `material/components/dialog/adaptive`, full-screen at compact and basic
above, and `createAdaptiveSelection()` from `material/components/menu/adaptive`, a bottom sheet with a radio list at
compact and a menu above. Each follows the window after mount, and keeps the same choice when the window crosses
600px while it is open.

## Margins, spacer and pane widths

**Coming in 3.23:** the values in the table above are Sass maps, so a build can change them:

| Variable | Holds |
|---|---|
| `$layout-margins` | The side margins by breakpoint: 16px at `compact`, 24px from `medium` |
| `$pane-spacer` | The space between panes: 24px |
| `$pane-fixed-widths` | The fixed pane by breakpoint: 360px at `expanded`, 412px at `large` and `extra-large` |

At `extra-large`, M3 makes the third pane a standard side sheet, at most 400px wide. The scaffold's [extra pane](scaffold.md#the-extra-pane)
takes that place, without the side sheet's 400px limit.

## Line length

M3 asks for 40 to 60 characters a line at every breakpoint, by adjusting margins and type.

**Coming in 3.23:** the `measure()` mixin and the `.mtrl-measure` class cap a block's width at 60 characters, or the width
you give.

## Reachability

On a tablet held sideways and an unfolded foldable, M3 notes that the top quarter of the screen is hard to reach
([medium](https://m3.material.io/foundations/layout/breakpoints/medium)). Keep the actions people use most out of it,
and not too close to the bottom edge either. This is a choice in your layout: no option sets it.

## What 3.23 brings

The work is tracked in [#2139](https://github.com/floor/material/issues/2139). Where it goes next is on material's [roadmap](https://github.com/floor/material/issues/1514).

| Change | What it is |
|---|---|
| M3 widths in Sass | `$breakpoints` takes the five M3 names; `md`, `lg` and `xl` move to 840, 1200 and 1600px. |
| Pane queries | The `breakpoint()` mixin and the scaffold's named containers. |
| The 600px fix | The dialog, the top app bar and the extended FAB took their compact form in a window exactly 600px wide. From 3.23 they take their medium form there. |
| One width source | The scaffold and `defineLayout()` read the widths from the stylesheet, so a build that changes `$breakpoints` changes them everywhere. |
| `observeSize()` | The breakpoint of the window or an element, after mount. |
| M3-named visibility classes | `.mtrl-hide-expanded-up` and their pane form. |
| Components that follow their pane | The card, the snackbar and search adapt to the pane they are in, not the window. |
| Adaptive dialog and selection | `createAdaptiveDialog()` and `createAdaptiveSelection()`. |
| `measure()` | The line-length cap. |
