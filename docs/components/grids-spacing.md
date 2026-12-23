---
created: 2026-12-23
updated: 2026-12-23
status: draft
description: M3's grid, rulers, spacing scale and density in the material library, inside a scaffold and out of one.
lead: Columns, rulers and space, on M3's 8px scale.
---

<!-- M3's rules on this page come from m3.material.io, read 2026-12-23 in the copy of the 2026-12-17 revision:
     foundations/layout/grids-spacing/{overview,grids,spacing,density} and styles/spacing/{overview,tokens,applying-spacing}. -->

# Grids and spacing

Material 3 lays a screen out on a grid that changes with the [breakpoint](breakpoints.md), lines its content up on
rulers, and spaces it on an 8px scale ([M3, grids and spacing](https://m3.material.io/foundations/layout/grids-spacing/overview)).
In `material` the [scaffold](scaffold.md) carries the grid and the rulers for the space it is given, and the
stylesheets carry the spacing and the density.

Version 3.23 completes grids and spacing. What is marked **coming in 3.23** isn't in a released version yet.

## The grid

M3's grid has 4 columns at compact, 8 at medium and expanded, and 12 at large and extra-large
([M3, grids](https://m3.material.io/foundations/layout/grids-spacing/grids)). The column count, width and spacing
change with the breakpoint.

| Breakpoint | Columns | Margins | Spacer |
|---|---|---|---|
| `compact` | 4 | 16px | — |
| `medium` | 8 | 24px | 24px |
| `expanded` | 8 | 24px | 24px |
| `large` | 12 | 24px | 24px |
| `extra-large` | 12 | 24px | 24px |

### In a scaffold

The scaffold sets the columns of its frame and of each pane, by its own width:

| Property | Holds |
|---|---|
| `--mtrl-scaffold-columns` | The frame's columns: 4, 8 or 12 |
| `--mtrl-scaffold-pane-columns` | The pane's own columns, in each pane |
| `--mtrl-scaffold-content-gutter` | The gutter inside a pane, the spacer by default |

A pane's content uses them as a grid:

```css
.gallery {
  display: grid;
  grid-template-columns: repeat(var(--mtrl-scaffold-pane-columns, 4), minmax(0, 1fr));
  gap: var(--mtrl-scaffold-content-gutter, 24px);
}
```

In script, `getRulers()` on the factory, or `rulers` on the element, holds the same numbers: `columns` for the frame,
and `panes[name].columns` and `width` for each pane.

### Outside a scaffold

`.mtrl-layout--grid` is an auto-fit grid: as many 200px columns as fit, 16px apart. `.mtrl-layout--grid-cols-4` and
the other counts, up to 12, fix the number. Neither follows M3's 4, 8 and 12 columns or its margins.

```html
<div class="mtrl-layout--grid">
  <article>One</article>
  <article>Two</article>
  <article>Three</article>
</div>
```

**Coming in 3.23:** `material/styles/layout-grid` and its `.mtrl-layout-grid` class: 4, 8 or 12 columns with M3's margins and
a 24px gap, by the window, by a container of your own, or by the scaffold pane. Its `.mtrl-col-span-1` to `-12` and
`-full` span columns, and never more than there are. `.mtrl-layout--grid` keeps its auto-fit.

## Bars, rails, then panes

M3 places the edges first: bars and rails, then the panes in what is left. The scaffold has a region for each: `top`
and `bottom` for bars, `leading` and `trailing` for rails, `top-rail` and `bottom-rail` for strips between the bars and the
panes.
The panes take the rest. [Regions](scaffold.md#regions) shows them.

## Rulers

Rulers are M3's alignment lines: where content starts, where a title lines up, where system bars end. The scaffold
publishes them as CSS custom properties, and as numbers in `getRulers()`:

| M3 ruler | In the scaffold |
|---|---|
| Margin | `--mtrl-scaffold-margin-start` and `--mtrl-scaffold-margin-end`; `marginStart`, `marginEnd` |
| Bar or safety region | `--mtrl-scaffold-safe-top`, `-bottom`, `-left`, `-right`, `-start` and `-end`; `--mtrl-scaffold-bar-top` and `-bar-bottom` |
| Title | `--mtrl-scaffold-title-ruler`: the rail's edge plus the leading margin |
| Rail | `--mtrl-scaffold-rail-edge` |
| Content 1 to 4 | **Coming in 3.23:** `--mtrl-scaffold-content-1` to `-4` |

A title over the panes starts where the content does:

```css
.page-title {
  padding-inline-start: var(--mtrl-scaffold-title-ruler, 16px);
}
```

M3 gives no numbers for the content rulers. Coming in 3.23, they are the library's own: four lines from the top of a pane's
content, a step apart that grows with the columns (8px at 4 columns, 16px at 8, 24px at 12), and yours to change.

## Margins

M3 lets the margin ruler move: a narrower margin for content-forward screens, a wider one for calm ones. The
scaffold's `margins` option has M3's `'standard'` (16px at compact, 24px wider) and two steps of the library's own,
`'compact'` (8px and 16px) and `'wide'` (24px and 32px). [Margins, safe areas and
rulers](scaffold.md#by-width) shows them.

M3 also lets some content go full width, like a photo grid, while the rest keeps its margins.

**Coming in 3.23:** `.mtrl-scaffold--bleed` on a single-pane or feed scaffold, with `.mtrl-bleed-layout` in the pane and
`.mtrl-bleed` on the content that goes edge to edge. Safe areas, rails and bars stay where they are.

## The spacing scale

M3 spaces everything on a scale whose base, `space100`, is 8dp; each token is named for its share of it in
hundredths, so `space50` is 4dp and `space200` 16dp
([M3, spacing tokens](https://m3.material.io/styles/spacing/tokens)). M3 publishes the tokens for Jetpack Compose and
lists the web as unavailable, so the web names below are the library's.

| M3 token | Value | `$spacing-scale` today | **Coming in 3.23** |
|---|---|---|---|
| `space0` | 0 | `'0'` | `--mtrl-space-0` |
| `space25` | 2px | — | `--mtrl-space-25` |
| `space50` | 4px | `'1'` | `--mtrl-space-50` |
| `space75` | 6px | — | `--mtrl-space-75` |
| `space100` | 8px | `'2'` | `--mtrl-space-100` |
| `space125` | 10px | — | `--mtrl-space-125` |
| `space150` | 12px | `'3'` | `--mtrl-space-150` |
| `space175` | 14px | — | `--mtrl-space-175` |
| `space200` | 16px | `'4'` | `--mtrl-space-200` |
| `space250` | 20px | `'5'` | `--mtrl-space-250` |
| `space300` | 24px | `'6'` | `--mtrl-space-300` |
| `space400` | 32px | `'8'` | `--mtrl-space-400` |
| `space450` | 36px | — | `--mtrl-space-450` |
| `space500` | 40px | `'10'` | `--mtrl-space-500` |
| `space600` | 48px | `'12'` | `--mtrl-space-600` |
| `space700` | 56px | `'14'` | `--mtrl-space-700` |
| `space800` | 64px | `'16'` | `--mtrl-space-800` |
| `space900` | 72px | — | `--mtrl-space-900` |

Today's `$spacing-scale` counts in 4px steps, and also has `'20'`, `'24'` and `'32'` (80, 96 and 128px), which M3
doesn't. `spacing()` reads it:

```scss
@use 'material/src/styles/abstract/variables' as v;

.panel {
  // 16px
  padding: v.spacing('4');
}
```

**Coming in 3.23:** `material/styles/space` sets the eighteen `--mtrl-space-*` properties, and `space()` reads the same scale
in Sass: `v.space(125)` is 10px. `$spacing-scale` and `spacing()` stay, as deprecated names. For a step M3 doesn't
have, follow its rule: a token is its number × 8px / 100, so `space225` is 18px.

## Padding, gap and margin

M3 has three kinds of spacing: padding inside an element, a gap between elements, and a margin outside one. Each
sits at a position: vertical or horizontal, top or bottom, leading or trailing. Leading and trailing swap in a
right-to-left language. M3 asks for padding and gaps before margins
([M3, spacing](https://m3.material.io/styles/spacing/overview)).

The spacing utilities apply today's scale: `.mtrl-p-4` pads 16px on every side, `.mtrl-gap-4` sets a 16px gap. Their
sides are physical (`.mtrl-pl-4`, `.mtrl-mr-4`): they stay on the left or right in a right-to-left page.

```html
<div class="mtrl-p-4 mtrl-gap-4">The content</div>
```

**Coming in 3.23:** `material/styles/spacing` and utilities on M3's scale with logical sides:
`.mtrl-padding-leading-100`, `.mtrl-margin-block-200`, `.mtrl-gap-150`, `.mtrl-row-gap-100` and the rest. Leading is
the start of the line, so it follows the page's direction. The physical classes keep working. In Sass,
`m.spacing(padding-inline-start, 125)` writes the token with its pixel fallback.

## Text that scales

M3 keeps the spacing when text grows to 200% ([M3, applying spacing](https://m3.material.io/styles/spacing/applying-spacing)).
The library's spacing is in pixels, so it doesn't follow the text size.

## Density

Density makes components tighter so more fits: 0 is the default, then −1, −2 and −3, each step usually taking 4px
off a component's height or vertical padding, with the text size unchanged
([M3, density](https://m3.material.io/foundations/layout/grids-spacing/density)). M3's rules:

- A person opts in to density; it is never the default.
- A target stays at least 48 × 48 CSS pixels at every density, even when what is drawn is smaller.
- Focused tasks, such as choosing from a menu, and alerts, such as snackbars and dialogs, keep their density.
- Density doesn't change by itself with the breakpoint or the orientation.

In `material`, `--mtrl-density` sets it, on any element: the components inside follow it.

```css
.data-view {
  --mtrl-density: -2;
}
```

The button, icon button, button group, split button, segmented button, list, text field, drawer and toolbar follow
it. The dialog, the snackbar, the menu and the bottom sheet set it back to 0 on their surface, as M3 asks. Nothing
changes it with the breakpoint. In a stylesheet of your own, `f.density()` follows it, with a floor the value never
passes:

```scss
@use 'material/src/styles/abstract/functions' as f;

.row {
  // 56px, 4px less a step, never under 40px
  min-height: f.density(56px, 40px);
}
```

**Coming in 3.23:** the menu and the select's menu follow the same scale, with `density` on the menu and `menuDensity` on
the select (`density` on the menu, `menuDensity` on the select). What is drawn stays compact; the space each row
takes follows the pointer. With a mouse or other fine pointer, a row keeps its compact pitch (36 to 38px at −3) and a
target of at least 24 × 24px. On a touch screen, or when the pointer is unknown, each row sits in its own 48px slot, so
it keeps a 48 × 48 target. `targetSize` on the menu, and `menu.targetSize` on the select, choose for an app:
`'auto'` (the default, by the pointer), `'compact'` or `'touch'`. In CSS, `--mtrl-menu-target-min` does the same:
`24px` or `48px`. The `dense` option stays, for the look it has today.

## Spacing as design

M3's [spacing page](https://m3.material.io/foundations/layout/grids-spacing/spacing) describes how space carries
meaning. In short:

- **Grouping**: related elements share a container (explicit) or sit close with space around them (implicit).
- **Rhythm**: the same space between related elements makes them easy to scan.
- **Similarity**: similar elements share their spacing and size, and leading thumbnails or icons line up.
- **Proximity**: a button sits close to what it acts on.
- **Continuity**: a row or column of related elements reads as one control.
- **Focal points and negative space**: key content keeps its place across screens, with generous space around it.

## What 3.23 brings

The work is tracked in [#2140](https://github.com/floor/material/issues/2140). Where it goes next is on material's [roadmap](https://github.com/floor/material/issues/1514).

| Change | What it is |
|---|---|
| Spacing tokens | `--mtrl-space-0` to `--mtrl-space-900` and `v.space()`, on M3's scale |
| Logical spacing utilities | Padding, margin and gap classes with leading and trailing sides, on M3's scale |
| A layout grid | `.mtrl-layout-grid`, 4, 8 or 12 columns with M3's margins, and column spans |
| Content rulers | `--mtrl-scaffold-content-1` to `-4` |
| Full-width content | `.mtrl-scaffold--bleed`, `.mtrl-bleed-layout` and `.mtrl-bleed` |
| Menu and select density | The −3 to 0 scale: tight under a fine pointer, 48px targets on touch |
