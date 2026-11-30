---
created: 2026-09-21
updated: 2026-11-30
status: published
---

# Navigation drawer

A navigation drawer holds an app's top-level destinations in a vertical list along one edge,
with dividers, section labels and expandable sections to group them. A destination is a button,
or a native link when it has an `href`. M3 has two: **standard**, inline in the layout
of an expanded window, and **modal**, over the page behind a scrim, for compact and medium
windows. For content rather than destinations, use a [sheet](sheet.md); for a short list of
actions, a [menu](menu.md). See the
[M3 navigation drawer guidelines](https://m3.material.io/components/navigation-drawer/overview).

## Usage

`items` are destinations, dividers (`type: 'divider'`) and section labels
(`type: 'section'`); `active` marks the current destination, and a `badge` is trailing text
such as an unread count. `activeIcon` is the icon shown while that destination is selected. The
web component takes it as `selected-icon`.

```example
navigation-drawer:
  headline: Mail
  open: true
  items:
    - { id: inbox, label: Inbox, icon: inboxIcon, badge: '24', active: true }
    - { id: outbox, label: Outbox, icon: outboxIcon }
    - { type: divider }
    - { type: section, label: Labels }
    - { id: family, label: Family, icon: labelIcon }
```

## Examples

### Links and expandable sections

A destination with an `href` is a real `<a>`: it navigates, it can be opened in a new tab,
and the current one carries `aria-current="page"` — server-rendered drawers expose the links
before client JavaScript loads.

```example
navigation-drawer:
  open: true
  headline: Workspace
  items:
    - { id: home, label: Home, icon: homeIcon, href: /, active: true }
    - { id: projects, label: Projects, icon: inboxIcon, href: /components/ }
    - { id: settings, label: Settings, icon: settingsIcon, href: /styles/ }
```

An item with an `items` list is an expandable section: its children are nested destinations, and
a chevron button beside its label opens and closes it. A click on the label does too, unless the
section is a destination itself (`selectable: true`, or an `href`): then it is chosen. A section
opens by itself to reveal the destination made active. (3.16 had no chevron button: the row was
the toggle. See [Upgrading to 3.17](upgrading.md).)

```typescript
import { createNavigationDrawer } from 'material/components/drawer';

const drawer = createNavigationDrawer({
  headline: 'Workspace',
  items: [
    { id: 'home', label: 'Home', icon: homeIcon, href: '/' },
    {
      id: 'projects',
      label: 'Projects',
      icon: inboxIcon,
      expanded: true,
      items: [
        { id: 'active', label: 'Active', href: '/components/' },
        { id: 'archived', label: 'Archived', href: '/docs/' },
      ],
    },
  ],
});
drawer.expandSection('projects');
document.body.append(drawer.element);
```

### Modal

A modal drawer opens over the page and locks it: the page does not scroll, and focus moves to
the active destination. The scrim and `Escape` close it; `dismissible: false` keeps it open.

```example
navigation-drawer:
  variant: modal
  headline: Mail
  items:
    - { id: inbox, label: Inbox, icon: inboxIcon, active: true }
    - { id: outbox, label: Outbox, icon: outboxIcon }
  action openNavigation: open
```

With `layer: 'top'`, a modal drawer is a native `<dialog>` in the top layer, above every
z-index and outside any clipping ancestor, and its scrim is the `::backdrop`. The web
component's `modal` drawer is always in the top layer.

### Dense, at the end

`dense` is the fifth step (`-5`, 36dp item height with a 48dp touch target, keeping typography,
24dp icons, badges, dividers and the `12px 0` sheet padding unchanged) on the `--mtrl-density`
scale; `position: 'end'` anchors the drawer to the end edge, which is the left in
right-to-left layouts. `width` is pixels as a number, or any CSS length.

```example
navigation-drawer:
  open: true
  dense: true
  position: end
  width: 280
  items:
    - { id: users, label: Users, active: true }
    - { id: billing, label: Billing }
    - { id: audit, label: Audit log }
```

A choice emits `select` with `{ id, label, index, originalEvent }`, `index` counting the
destinations only; the web component dispatches `change` with `{ value }`, the destination's
id. `setActive()`, `setBadge()` and `setItems()` keep the drawer in step with the app, and emit
nothing.

## API

<!-- API: generated from mtrl's types and <m-drawer>'s spec in a later step. Until then these
tables are hand-written: keep them in line with the code, and add no prose restating them. -->

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `variant` | `'standard' \| 'modal'` | `'standard'` | Inline, or over the page with a scrim |
| `position` | `'start' \| 'end'` | `'start'` | Which edge it anchors to; mirrors under RTL |
| `open` | `boolean` | `false` | Whether it starts open |
| `dismissible` | `boolean` | `true` | Whether the scrim and Escape close a modal drawer |
| `layer` | `'top'` | `undefined` | A modal drawer in the top layer, as a native `<dialog>` |
| `headline` | `string` | `undefined` | Text above the destinations |
| `ariaLabel` | `string` | the headline, or `'Navigation'` | The drawer's accessible name |
| `items` | `NavigationDrawerItemConfig[]` | `[]` | Destinations, dividers and section labels |
| `width` | `string \| number` | `360` | Width; a number is pixels. Set as `--mtrl-drawer-width` on the root |
| `dense` | `boolean` | `false` | Step `-5` on the `--mtrl-density` scale (36dp item height with a 48dp hit target; type and 24dp icons stay unchanged) |
| `ripple` | `boolean` | `true` | Press ripple on items, clipped to the item shape |
| `class` | `string` | `undefined` | Extra CSS classes |
| `prefix` | `string` | `'mtrl'` | Class-name prefix |
| `componentName` | `string` | `'drawer'` | Component name used in class generation |
| `onSelect` | `(event: DrawerSelectEvent) => void` | `undefined` | Called when a destination is chosen |
| `onExpand` / `onCollapse` | `(event: DrawerSectionEvent) => void` | `undefined` | Called when a section opens or closes |
| `onOpen` / `onClose` | `() => void` | `undefined` | Called when it opens or closes |

#### Items

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `type` | `'item' \| 'divider' \| 'section'` | `'item'` | What this entry is |
| `id` | `string` | `undefined` | Identifier, used by `setActive`, `setBadge` and the select event |
| `label` | `string` | `undefined` | Destination text, and the text of a `section` |
| `icon` | `string` | `undefined` | Leading icon, as an HTML string |
| `activeIcon` | `string` | `undefined` | Icon shown while this destination is selected, as an HTML string. The element takes it as `selected-icon` |
| `href` | `string` | `undefined` | Makes the destination a native `<a>` link instead of a button |
| `items` | `NavigationDrawerItemConfig[]` | `undefined` | A non-empty list makes this item an expandable section, its children nested destinations |
| `expanded` | `boolean` | omitted: a child's `active` decides | Whether a section starts expanded — omitted opens the section when one of its children is `active`; an explicit `false` stays closed |
| `selectable` | `boolean` | `false` | Makes a section without an `href` a destination, its chevron beside it. From 3.17 |
| `badge` | `string` | `undefined` | Trailing text, such as an unread count |
| `active` | `boolean` | `false` | Whether this destination starts selected |
| `disabled` | `boolean` | `false` | Cannot be clicked or reached by the arrow keys, and carries `aria-disabled` |
| `sectionLabel` | `string` | `undefined` | Section text, as an alternative to `label` |

### Methods

| Method | Returns | Description |
|--------|---------|-------------|
| `open()` / `close()` / `toggle()` | `DrawerComponent` | Opens or closes it; opening moves focus to the active destination, or the first |
| `isOpen()` | `boolean` | Whether it is open |
| `setActive(id)` / `getActive()` | `DrawerComponent` / `string \| null` | The current destination |
| `setItems(items)` / `getItems()` | `DrawerComponent` / `NavigationDrawerItemConfig[]` | Replaces or reads the whole list |
| `setBadge(id, badge)` | `DrawerComponent` | Sets a badge, or clears it with `''` |
| `expandSection(id)` / `collapseSection(id)` / `toggleSection(id)` | `DrawerComponent` | Opens, closes or flips an expandable section |
| `isSectionExpanded(id)` | `boolean` | Whether a section is open |
| `getExpandedSections()` | `string[]` | The ids of the expanded sections |
| `setHeadline(text)` / `getHeadline()` | `DrawerComponent` / `string` | The headline |
| `on(event, handler)` / `off(event, handler)` | `DrawerComponent` | Events |
| `addClass(...classes)` | `DrawerComponent` | Adds classes to the root |
| `getClass(name)` | `string` | A class name with the component prefix |
| `destroy()` | `void` | Removes the scrim, unbinds the key handler, restores page scrolling |

### Events

| Event | Payload | Description |
|-------|---------|-------------|
| `select` | `{ id, value, label, index, originalEvent }` | A destination was chosen |
| `expand` / `collapse` | `{ id, value, label, expanded }` | An expandable section opened or closed; the web component forwards `{ value, expanded }` |
| `open` / `close` | none | The drawer opened or closed |

`<m-drawer-item>` takes `value`, `icon`, `selected-icon`, `badge`, `label`, `href` and
`disabled`, or `type` for a section or divider; nested `<m-drawer-item>` elements make it an
expandable section, which the `expanded` attribute starts open.

## Accessibility

- A standard drawer is a `navigation` landmark, a modal one a `dialog` with `aria-modal`; both
  are named by `ariaLabel`, or the headline, or "Navigation". Name them when a page has more
  than one navigation landmark.
- Each destination is a button in the tab order — a native `<a>` when it has an `href` —
  and the current one carries `aria-current="page"`; disabled ones are `aria-disabled` and
  out of the tab order. Dividers are separators.
- An expandable section's chevron is a button with `aria-expanded`, named by the section, with a
  tab stop of its own; a collapsed section's children are inert, out of the tab order and unreachable by the arrow keys. A section
  opens by itself to reveal the destination made active, `setActive()` included.
- `Up` and `Down` move between destinations and wrap, `Home` and `End` go to the ends, and
  `Enter` or `Space` activates — on a chevron it opens or closes the section. `ArrowRight`
  and `ArrowLeft` open and close sections, following the reading direction.
- A modal drawer keeps focus inside and the page behind inert until it closes.

## Styling

`width` is set inline on the root as `--mtrl-drawer-width`, which the sheet reads. A standard
drawer animates its width between 0 and that, so the page reflows around it; a modal drawer
keeps its width and slides its sheet in over the page.

```css
.mtrl-drawer { }                                          /* the root */
.mtrl-drawer--open, .mtrl-drawer--standard, .mtrl-drawer--modal { }
.mtrl-drawer--start, .mtrl-drawer--end, .mtrl-drawer--dense { }
.mtrl-drawer__scrim { }                                   /* modal only; --visible while open */
.mtrl-drawer__sheet { }                                   /* the panel that slides */
.mtrl-drawer__headline, .mtrl-drawer__items { }
.mtrl-drawer__item, .mtrl-drawer__item-icon, .mtrl-drawer__item-label, .mtrl-drawer__item-badge { }
.mtrl-drawer__active-indicator { }                        /* the shape behind the current destination */
.mtrl-drawer__divider, .mtrl-drawer__section-label { }
```

Custom properties on the drawer:

| Property | Default | Changes |
|----------|---------|---------|
| `--mtrl-drawer-child-indent` | `12px` | The indent of a section's rows under a header with an icon |
| `--mtrl-drawer-section-child-indent` | `0px` | The same under a header without one |
| `--mtrl-drawer-selected-label-weight` | `500` | The selected destination's weight |
| `--mtrl-drawer-section-motion-duration`, `--mtrl-drawer-section-motion-easing` | the menu's | A section's opening and closing |
| `--mtrl-drawer-section-reveal-scale` | the menu's | Its scale as it opens; `1` keeps the rows at full size |

## Measurements

| Attribute | Value |
|-----------|-------|
| Width | 360dp, and at most the window less 56dp for a modal drawer |
| Corners | 16dp on the edge away from the anchor |
| Destination | 56dp tall, 12dp from the sheet's sides, a 28dp pill; icon 24dp, 12dp before the label |
| Selected label | Weight 500; `--mtrl-drawer-selected-label-weight` changes it |
| Divider | 1dp `outline-variant`, inset 28dp |
