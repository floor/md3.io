---
created: 2026-12-23
updated: 2026-12-23
status: draft
description: How the material library follows a right-to-left page, what mirrors and what must not, and how to keep a region left-to-right.
lead: Set dir once; the components follow it, wherever they are.
---

<!-- M3's rules on this page come from m3.material.io's bidirectionality page, read 2026-12-23 in the copy of the
     2026-12-17 revision: foundations/layout/bidirectionality-rtl. -->

# Right-to-left

Arabic, Hebrew, Persian and Urdu are written from right to left. In those languages a layout mirrors: what sits on
the left in English sits on the right, and reading starts at the top right. Not everything mirrors, though: charts,
media controls and clocks keep their direction ([M3, bidirectionality and
RTL](https://m3.material.io/foundations/layout/bidirectionality-rtl)).

In `material`, you set `dir` and the components follow it. What is marked **coming in 3.23** isn't in a
released version yet.

## Set the direction

Put `dir="rtl"` on the page, or on the part of it that is right-to-left, with its language:

```html
<html lang="ar" dir="rtl">
```

Each component takes the direction of its **nearest** element with a `dir`, the way the browser does for text. A
component in a `dir="ltr"` region of a right-to-left page stays left-to-right. The library marks each root it manages
that resolves right-to-left with the class `mtrl-rtl`, and a left-to-right root inside a right-to-left ancestor with
`mtrl-ltr`, and keeps them current when `dir` changes or the element moves. Web components carry it into their shadow roots, where an ancestor's `dir` can't be seen by a selector.

A factory follows the same rule, from where its element is placed:

```typescript
import createScaffold from 'material/components/scaffold';
import 'material/styles/base';
import 'material/styles/scaffold';

const page = document.createElement('div');
page.dir = 'rtl';
page.lang = 'he';
document.body.append(page);

const list = document.createElement('nav');
const detail = document.createElement('article');
createScaffold({ layout: 'list-detail', panes: { list, detail }, container: page });
```

The list now sits on the right and the detail on its left.

## What mirrors

The components lay out with logical properties, start and end instead of left and right, so their order, padding,
corners and insets swap with the direction:

| M3 asks | In `material` |
|---|---|
| The canonical layouts (list-detail, feed, supporting pane) mirror | The scaffold mirrors every layout, its regions and its drag handle's arrows. |
| The navigation rail sits on the leading edge, the right in RTL | The rail sits at the start; the scaffold's `leading` region is on the right. |
| App bars mirror their layout | The top app bar mirrors. Its navigation icon is the app's; see [icons](#icons). |
| Toolbars mirror the order of their tools | The toolbar mirrors the order of its tools. |
| Text field icons swap sides | The text field's leading and trailing icons swap. |
| A chip's trailing icon stays at the end | The chip's trailing icon is on the left in RTL. |
| Linear progress fills from the right | It does, except in Hebrew (below). |
| Swipes mirror | The drawer opens from the start side, and the carousel's arrow keys follow the direction. Swipes on tabs and the carousel are checked in 3.23. |

The slider mirrors as well: its track starts at the right, and the arrow keys follow the track as drawn.

## What doesn't mirror

### Time

M3 keeps circular time as it is: a circular progress indicator turns clockwise in every language, and so do clocks.
Linear progress fills from the right in most RTL languages, **but stays left-to-right in Hebrew**. The library does
both: `lang="he"` (or `iw`) on the page or an ancestor keeps linear progress filling from the left.

Clock icons, circular refresh icons and arrows that turn clockwise never mirror.

### Media, charts and code

M3 keeps media controls (play, the seek bar, the time) left-to-right in every language, and charts left-to-right in
Persian and Urdu. Wrap them in a `dir="ltr"` region: it stays left-to-right inside a right-to-left page, because each
component takes its nearest `dir`.

```html
<article dir="rtl" lang="ur">
  <h2>…</h2>
  <div class="player" dir="ltr">
    <!-- the controls and the seek bar -->
  </div>
</article>
```

Keep the captions around the region in the page's direction; only the controls, the chart or the widget go inside.
A popup the region opens into a container of its own, such as a menu, needs that container inside the region or with
the same `dir`.

**Coming in 3.23:** this is guaranteed and tested inside an RTL page: a slider's minimum and fill start on the left, linear
progress fills from the left, a carousel starts on the left, and a time picker keeps its order. It needs no option or
class, only `dir="ltr"`.

## Icons

A directional icon points somewhere: back, forward, send, a chevron. M3 mirrors them in RTL. The help icon mirrors in
Urdu and Persian only.

Today the library mirrors its own chevrons, in the date picker. An icon you pass a component, such as the top app
bar's back arrow, is drawn as you give it: mirror it in your stylesheet.

```css
[dir="rtl"] .back-icon { transform: scaleX(-1); }
```

**Coming in 3.23:** an icon can be marked directional, and then mirrors in RTL with the rest of the component:

- `iconDirectional: true` beside `icon` in a component's config, the `icon-directional` attribute on its element:
  the button, icon button, FAB, extended FAB, navigation bar and rail destinations, drawer, menu, chips, tabs and text
  fields.
- The same suffix for a component's other glyphs: `leadingIconDirectional`, `trailingIconDirectional`,
  `selectedIconDirectional`, `activeIconDirectional` (`selected-icon-directional` on a navigation item).
- `directional: true` on a list item's leading or trailing icon.
- The app bar's back button is an icon button: give it `icon-directional`.
- `.mtrl-icon--directional` on the glyph's box, for markup of your own.

Each flag is separate, so a directional arrow can toggle to a check that doesn't mirror. The library can't tell what
an SVG means: mark back, forward and send; mark help only for Urdu and Persian; never mark clock, refresh, clockwise
progress or media icons. The date picker's chevrons keep their own mirroring.

## Text

M3 asks for right-to-left content to be both aligned and written right to left, and warns about entry, the cursor,
punctuation, phone numbers and URLs. An email address keeps its domain on the right of the name.

Text in the components aligns and flows with `dir`. For what people type, set `dir="auto"` on the input, so a line
takes the direction of its first strong letter, and `dir="ltr"` on an email, URL or phone number field, whose
characters read left to right even in an RTL page. Its label stays right-to-left.

**Coming in 3.23:** the text field sets `dir="auto"` on its input by default, and `dir="ltr"` for the types `email`, `url`
and `tel`. `inputDir` (`input-dir` on the element) overrides it: `'auto'`, `'ltr'`, `'rtl'`, or `'inherit'`, which
leaves the input without its own `dir`, as before 3.23. Only the input changes: the label, the outline, the supporting
text, the prefix, the suffix and the icons stay in the field's direction, and the server sends the same attribute.

## In your own styles

The library's stylesheets mirror through its own direction helpers. A stylesheet of yours can use logical properties,
which need nothing more:

```css
.card-actions {
  padding-inline-start: 16px;
  margin-inline-end: auto;
}
```

For a rule logical properties can't express, such as a transform, the `rtl()` mixin writes the right-to-left form.
It follows the same nearest-`dir` rule as the components, inside shadow roots too:

```scss
@use 'material/src/styles/abstract/mixins' as m;

.next-arrow {
  transform: none;

  @include m.rtl {
    transform: scaleX(-1);
  }
}
```

`d.start()` and `d.end()` set an inline inset, and `d.corners()` a rounded corner, on the start or end side:

```scss
@use 'material/src/styles/abstract/direction' as d;

.ribbon {
  position: absolute;
  @include d.start(12px);
}
```

## Check an app

- Switch the page to `dir="rtl"` and the right `lang`, and go through each screen.
- The navigation sits on the right, the panes swap, back arrows point right.
- Progress fills from the right, except in Hebrew. Circular progress, clocks and refresh icons don't move.
- Media players, charts and code stay left-to-right.
- Type a sentence in each text field, an email address, a URL and a phone number.
- Swipe where the app swipes: drawers, sheets, carousels, tabs.

The settings of this site have a direction switch, for a look at every component in RTL.

## What 3.23 brings

The work is tracked in [#2141](https://github.com/floor/material/issues/2141). Where it goes next is on material's [roadmap](https://github.com/floor/material/issues/1514).

| Change | What it is |
|---|---|
| Directional icons | `iconDirectional` and its kin, `icon-directional`, `.mtrl-icon--directional` |
| Left-to-right regions | `dir="ltr"` guaranteed for the slider, progress, the carousel and the time picker in an RTL page |
| Text input direction | `dir="auto"` by default, `dir="ltr"` for email, URL and phone fields, and `inputDir` |
| More components checked | The badge, tooltip, tabs, time picker, slider, carousel, select and the floating toolbar's FAB, measured in RTL and fixed where they don't mirror |
