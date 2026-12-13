---
created: 2026-09-21
updated: 2026-12-13
status: published
---

# App bars

An app bar shows the current screen's title, a navigation button and the screen's most
important actions. Material includes **small** and **centre-aligned** single-row bars,
**medium** and **large** baseline bars, and **medium flexible** and **large flexible** bars.
The flexible variants support a subtitle, centred text and an image above the title. M3 Expressive
recommends the flexible variants for new designs.
[M3 Expressive update](https://m3.material.io/components/app-bars/overview#0d652c97-f778-4d07-819b-58386137aa32)

## Usage

The leading button is the navigation icon; the actions go at the trailing end. Icon buttons
need `ariaLabel` to name them.

```example
app-bar:
  title: Inbox
  leading: { icon: backIcon, ariaLabel: Back }
  actions:
    - { icon: searchIcon, ariaLabel: Search }
    - { icon: moreIcon, ariaLabel: More options }
```

## Examples

### A large flexible bar that compresses

Past `scrollThreshold` pixels of window scroll, the bar takes its scrolled state:
`surface-container` and one level of elevation. A medium, large or flexible bar compresses
to 64dp, moving the title into the top row. Use `compressible: false` to keep its height.

```example
app-bar:
  type: large-flexible
  title: Photos
  subtitle: Summer collection
  titleAlign: center
  scrollThreshold: 8
```

### Following another scroller

`scrollTarget` follows an element's scrolling in place of the window's: the element, or a
selector. The web component follows the element whose id `scroll-target` names.
`scrollable: false` follows nothing: such a bar is driven with `setScrollState(scrolled)`.

```example
app-bar:
  type: medium
  title: Messages
  scrollable: false
```

The bar is `position: absolute` at the top of its container, so that container needs
`position: relative`, and it takes no room in the flow: what follows starts under it. Give the
content the bar's height as top padding, or put the bar in a
[scaffold](scaffold.md)'s `top`. `setType()` switches the type and keeps what is in the leading and
trailing containers.

## API

<!-- API: generated from mtrl's types and <m-app-bar>'s spec in a later step. Until then these
tables are hand-written: keep them in line with the code, and add no prose restating them. -->

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `type` | `'small' \| 'center' \| 'medium' \| 'large' \| 'medium-flexible' \| 'large-flexible'` | `'small'` | Height and headline placement |
| `title` | `string` | — | The headline |
| `subtitle` | `string` | — | Supporting text on flexible bars |
| `titleAlign` | `'start' \| 'center'` | `'start'` | Align the title and subtitle on flexible bars. Use `headline-align` on the web component. |
| `image` | `HTMLElement` | — | Noninteractive image or logo above the expanded title on flexible bars. Use `slot="image"` on the web component. |
| `scrollable` | `boolean` | `true` | Follow `window` scrolling and toggle the scrolled state |
| `compressible` | `boolean` | `true` | Let a medium, large or flexible bar compress to one row once scrolled |
| `scrollThreshold` | `number` | `4` | Pixels of scroll before the scrolled state turns on |
| `scrollTarget` | `HTMLElement \| string` | the window | The element whose scrolling the bar follows, or a selector for it; `scroll-target` on the web component. Ignored with `scrollable: false`. From 3.17 |
| `insetLayout` | `'standard' \| 'wide'` | `'standard'` | `wide` keeps the insets and 40dp buttons of 3.16; `inset-layout` on the web component. From 3.17 |
| `onScroll` | `(scrolled: boolean) => void` | — | Called each time the scrolled state flips |
| `tag` | `string` | `'header'` | The element to build the bar from |
| `class` | `string` | — | Extra classes on the element |
| `prefix` | `string` | `'mtrl'` | Class-name prefix |
| `componentName` | `string` | `'top-app-bar'` | Name used in class generation |

### Methods

| Method | Returns | Description |
|--------|---------|-------------|
| `setTitle(title)` / `getTitle()` | `TopAppBar` / `string` | The headline |
| `setSubtitle(subtitle)` | `TopAppBar` | Updates the flexible bar’s subtitle |
| `setTitleAlign(alignment)` | `TopAppBar` | Aligns the flexible bar’s title and subtitle |
| `addLeadingElement(element)` | `TopAppBar` | Appends to the leading container |
| `addTrailingElement(element)` | `TopAppBar` | Appends to the trailing container |
| `setType(type)` | `TopAppBar` | Switches type, keeping the containers and their contents |
| `setScrollState(scrolled)` | `TopAppBar` | Turns the scrolled state on or off |
| `getHeadlineElement()` | `HTMLElement` | The `<h1>` holding the headline |
| `getLeadingContainer()` / `getTrailingContainer()` | `HTMLElement` | The containers |
| `destroy()` | `void` | Removes the bar and its window scroll listener |

### Events

The bar emits no events: `onScroll` reports the scrolled state, once per change.

## Accessibility

<!-- accessibility -->

## Styling

The small type has no modifier class. The colors are the theme's: `surface` behind
`on-surface`, and `surface-container` once scrolled.

```css
.mtrl-top-app-bar { }
.mtrl-top-app-bar--center, .mtrl-top-app-bar--medium, .mtrl-top-app-bar--large { }
.mtrl-top-app-bar--medium-flexible, .mtrl-top-app-bar--large-flexible { }
.mtrl-top-app-bar--compressible, .mtrl-top-app-bar--scrolled { }
.mtrl-top-app-bar__leading, .mtrl-top-app-bar__headline, .mtrl-top-app-bar__trailing { }
.mtrl-top-app-bar__row { }   /* medium and large only */
```

## Measurements

| Attribute | Value |
|-----------|-------|
| Height | 64dp small, centre-aligned and compressed. Baseline medium is 112dp and large is 152dp. Medium flexible starts at 112dp, or 136dp with a subtitle. Large flexible starts at 120dp, or 152dp with a subtitle. |
| Headline | Title Large (small, centre-aligned, compressed), Headline Small (medium), Headline Medium (large and medium flexible), Display Small (large flexible) |
| Edge | 4dp before a 48dp edge button |
| Space after the leading button | 24dp |
| Space between actions | 8dp |
| Scrolled | Elevation level 2 |
