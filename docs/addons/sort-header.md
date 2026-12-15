---
created: 2026-12-15
updated: 2026-12-15
status: published
title: Sort header
description: Sort a semantic table with a column heading.
---

# Sort header

A Sort header adds a Material button to a table's column heading. A click, Enter or Space requests a direction; the application orders the rows and calls `setDirection` to commit it. The heading exposes the committed direction through `aria-sort`.

## Use it in a table

Import `createSortHeader` from `material-addons/components/sort-header`, and the `material-addons/styles` sheet. Pass a non-empty `label`, an optional `direction` (`ascending`, `descending` or `null`), and an `onSort` callback. Replace the table's column heading with the returned `element`.

Clear the former heading with `setDirection(null)` when sorting another column. Call `destroy()` when removing the table. The playground includes complete inventory and delivery-time examples with row sorting.

[Read the add-on's source and example](https://github.com/floor/material-addons/tree/main/src/components/sort-header#sort-header).
