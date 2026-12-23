---
created: 2026-12-22
updated: 2026-12-22
status: draft
description: Build a whole app with the material library. The scaffold frames each screen, and its layouts place the panes by the space it is given.
lead: One frame for a whole app: the scaffold and its layouts.
---

# Layout

With `material`, a whole app has one frame: the [scaffold](scaffold.md). It holds the panes, the bars at the top
and bottom and the rails at the sides. It lays them out by the width of its own box, not the window's. So one
scaffold can be a whole app's page, and another can sit inside a card, a dialog's content or a phone-sized preview.

## Layouts

A scaffold's layout names its panes and says where each one goes:

- `list-detail`, the default: a list and its detail.
- `supporting-pane`: a main pane and a supporting one.
- `feed`: one pane at every width, named "Feed".
- `single-pane`: one pane at every width.

The [scaffold's layouts](scaffold.md#layouts) show each one.

## By width

The scaffold measures its own width. From that width it picks a size class, and with it the margins and the number of
panes. A phone-sized scaffold shows one pane, and a wide one shows two. [By width](scaffold.md#by-width) gives the
widths.

## Breakpoints, grids and spacing

The widths at which a layout changes are M3's five [breakpoints](breakpoints.md), the same in the stylesheets, in
plain CSS and in script. The scaffold's columns, its rulers, the spacing scale and density are in
[grids and spacing](grids-spacing.md). How the layout mirrors in Arabic, Hebrew, Persian and Urdu is in
[right-to-left](rtl.md).

## On the server

A scaffold is drawn on the server like every other component. Its panes are in place on the first paint, before
any script runs ([server rendering](server-rendering.md)).
