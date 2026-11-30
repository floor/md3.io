---
created: 2026-09-21
updated: 2026-11-30
status: published
---

# Tabs

Tabs organize related content at the same level, one view at a time. M3 has two variants:
**primary** tabs sit at the top of the content pane, under an app bar, and **secondary**
tabs subdivide one of those views. Tabs are for related content, not sequential steps. See
the [M3 tabs guidelines](https://m3.material.io/components/tabs/overview).

## Usage

Start one tab with `state: 'active'`; the component does not pick one. `change` fires with the
tab's `value` whenever the selection changes.

```example
tabs:
  tabs:
    - { text: Flights, value: flights, state: active }
    - { text: Trips, value: trips }
    - { text: Explore, value: explore }
  on change: showPanel(value)
```

## Examples

### Icons and a badge

With a label, the icon sits above it and the row is 64dp tall. A tab with an icon and no
label needs `ariaLabel`; without it the tab's name falls back to its value. A badge is a
count or a short text, four characters at most.

```example
tabs:
  tabs:
    - { text: Video, value: video, icon: videoIcon, state: active }
    - { text: Photos, value: photos, icon: photoIcon, badge: 3 }
    - { text: Audio, value: audio, icon: audioIcon }
```

### Secondary

```example
tabs:
  variant: secondary
  tabs:
    - { text: Overview, value: overview, state: active }
    - { text: Specifications, value: specs }
```

### Panels

Give each panel `role="tabpanel"`, the id `tabpanel-<groupId>-<value>` and
`aria-labelledby="tab-<groupId>-<value>"`, when `value` is only `[A-Za-z0-9_-]`.
Any other character gets a derived id (`tabPanelIdFor`) instead of that pattern.
The tabs point at their panels with
`aria-controls`, and show and hide them as the selection changes. Pin `groupId` in the
factory's options, or the id is allocated. Keep a pinned group id to `[A-Za-z0-9_]`.

```html
<div role="tabpanel" id="tabpanel-travel-flights" aria-labelledby="tab-travel-flights">…</div>
<div role="tabpanel" id="tabpanel-travel-trips" aria-labelledby="tab-travel-trips" hidden>…</div>
```

The factory's row scrolls by default; `scrollable: false` divides it evenly between the tabs
(fixed tabs). The web component takes the tabs, `variant`, the selection and `scrollable="false"`
(from 3.17.0-next.4).

Set the `responsive` option on `createTabs` to switch a tab group's layout on narrow screens.
The behaviour is a plugin: import `tabsResponsive` from `material/components/tabs/responsive`
and pass the result as the option.

```typescript
import { createTabs } from 'material/components/tabs';
import { tabsResponsive } from 'material/components/tabs/responsive';

const responsiveTabs = createTabs({
  tabs: [
    { text: 'Video', value: 'video', icon: videoIcon, state: 'active' },
    { text: 'Photos', value: 'photos', icon: photoIcon },
  ],
  responsive: tabsResponsive({
    smallScreen: { layout: 'icon-only' },
    breakpoints: { small: 600 },
  }),
});
```

Below the small breakpoint (600px by default), tabs built with an icon and a label take
`smallScreen.layout` (`'icon-only'` by default), and the group carries the
`mtrl-tabs--responsive-small` class while it does. The layout applies while the group is created, so a
narrow page never paints the built layout first. `setupResponsiveBehavior(tabs, config)` still
works and is deprecated in favour of the option; it is removed in 4.0.

## API

<!-- API: generated from mtrl's types and <m-tabs>'s spec in a later step. Until then these
tables are hand-written: keep them in line with the code, and add no prose restating them. -->

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `tabs` | `TabConfig[]` | `[]` | The tabs to build, in order |
| `variant` | `'primary' \| 'secondary'` | `'primary'` | Primary or secondary tabs |
| `scrollable` | `boolean` | `true` | A horizontally scrolling row, 52dp in from both edges. `false` divides the row evenly between the tabs (fixed tabs) |
| `showDivider` | `boolean` | `true` | The 1dp divider along the bottom of the row |
| `autoActivate` | `boolean` | `false` | Whether an arrow key also selects the tab it moves to. By default it only moves focus, and Space or Enter selects |
| `responsive` | `(tabs: TabsComponent) => void` | `undefined` | Responsive layout plugin from `tabsResponsive(config)` in `material/components/tabs/responsive` |
| `indicator` | `IndicatorConfig` | `{}` | The active indicator (below) |
| `groupId` | `string` | allocated | The id every tab's id is built from, `tab-<groupId>-<value>`. Pin it when ids must survive a re-render |
| `on` | `{ change }` | `undefined` | Event handlers registered at creation, as with `on()` |
| `class` | `string` | `undefined` | Additional CSS classes on the row |
| `prefix` | `string` | `'mtrl'` | Prefix for CSS class names |

#### Tab options

Each entry of `tabs`, and the argument to `addTab()`.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `text` | `string` | `undefined` | The label |
| `icon` | `string` | `undefined` | Icon as SVG markup. With a label, the icon sits above it and the row is 64dp tall |
| `ariaLabel` | `string` | `undefined` | The accessible name of a tab with an icon and no label; without it the name falls back to the tab's text, then its `value`, with any badge count joined after |
| `value` | `string` | `undefined` | Identifies the tab to `change`, `setActiveTab()` and its panel |
| `state` | `'active' \| 'inactive'` | `'inactive'` | Whether the tab starts active |
| `disabled` | `boolean` | `false` | Whether the tab starts disabled |
| `badge` | `string \| number` | `undefined` | Badge content; keep it to four characters, including a "+" |
| `badgeConfig` | `object` | `undefined` | Options for the badge: `variant`, `color`, `size`, `position`, `max` |
| `ripple` | `boolean` | `true` | Whether pressing the tab shows the ripple |
| `class` | `string` | `undefined` | Additional CSS classes on the tab |

#### Indicator options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `widthStrategy` | `'auto' \| 'content' \| 'dynamic' \| 'fixed'` | `'auto'` | `auto`: the label's width inset 2dp on each side (24dp at least) for primary tabs, the whole tab for secondary ones |
| `height` | `number` | 3 primary, 2 secondary | Height in pixels |
| `color` | `string` | theme `primary` | The indicator's color |
| `visible` | `boolean` | `true` | Whether it starts shown; `getIndicator().hide()` and `show()` change it later |
| `fixedWidth` | `number` | `40` | Width for the `fixed` strategy |
| `animationDuration` | `number` | spring | Replaces Material's default spatial spring with a fixed duration in milliseconds |
| `animationTiming` | `string` | spring | An easing to use with `animationDuration` |

### Methods

#### Tabs

| Method | Returns | Description |
|--------|---------|-------------|
| `addTab(config)` | `TabComponent` | Builds a tab and appends it |
| `add(tab)` | `TabsComponent` | Appends a tab built with `createTab` |
| `removeTab(tabOrValue)` | `TabsComponent` | Removes and destroys a tab |
| `getTabs()` | `TabComponent[]` | The tabs, in order |
| `getActiveTab()` | `TabComponent \| null` | The active tab |
| `setActiveTab(tabOrValue)` | `TabsComponent` | Selects a tab, updates its panels and emits `change`. An unknown value clears the selection |
| `getIndicator()` | `TabIndicator` | The indicator: `show()`, `hide()`, `setColor()`, `update()` |
| `on(event, handler)` / `off(event, handler)` | `TabsComponent` | Events: `change` |
| `destroy()` | `void` | Destroys every tab and the row |

#### Tab

| Method | Returns | Description |
|--------|---------|-------------|
| `getValue()` / `setValue(value)` | `string` / `TabComponent` | The tab's value |
| `isActive()` | `boolean` | Whether the tab is selected |
| `setText(text)` / `getText()` | `TabComponent` / `string` | The label |
| `setIcon(icon)` / `getIcon()` | `TabComponent` / `string` | The icon |
| `setBadge(content)` / `getBadge()` / `showBadge()` / `hideBadge()` | `TabComponent` / `string` | The badge |
| `enable()` / `disable()` | `TabComponent` | Disabled state |
| `on(event, handler)` / `off(event, handler)` | `TabComponent` | Events: `click`, `focus`, `blur` |
| `destroy()` | `void` | Removes the tab |

### Events

| Event | Payload | Description |
|-------|---------|-------------|
| `change` | `{ tab, value }` | The selected tab changed, by pointer, keyboard or `setActiveTab()`. `tab` and `value` are `null` when an unknown value cleared the selection |

The web component's `change` carries `{ value }`.

## Accessibility

- The row is a `tablist`, each tab a `tab` with `aria-selected`, and a panel supplied as above
  a `tabpanel` linked by `aria-controls`. Name the row with `aria-label` when nothing else on
  the page does.
- The row is one Tab stop, on the selected tab. The arrows move focus between tabs, following
  the reading direction; `Home` and `End` go to the ends; disabled tabs are skipped.
- `Space` or `Enter` selects the focused tab; with `autoActivate`, every arrow press selects.
- The 3dp focus ring is drawn inside the tab, so the row's edge never clips it.

## Styling

```css
.mtrl-tabs { }                          /* the row */
.mtrl-tabs--primary, .mtrl-tabs--secondary, .mtrl-tabs--scrollable { }
.mtrl-tabs__scroll { }                  /* the scrolling container */
.mtrl-tabs__indicator, .mtrl-tabs__divider { }
.mtrl-tabs--responsive-small { }        /* below the small breakpoint */

.mtrl-tab { }                           /* one tab, a button */
.mtrl-tab--active { }
.mtrl-tab--text-only, .mtrl-tab--icon-only, .mtrl-tab--icon-and-text { }
.mtrl-tab-panel { }
```

## Measurements

From the M3 tabs specs, then Compose's `PrimaryNavigationTabTokens` and
`SecondaryNavigationTabTokens`:

| Attribute | Value |
|-----------|-------|
| Height | 48dp with a label or an icon, 64dp with both |
| Label | Title Small; `primary` (primary) or `on-surface` (secondary) when active, `on-surface-variant` when inactive |
| Icon | 24dp |
| Tab padding | 16dp on each side |
| Primary indicator | 3dp, `primary`, top corners 3dp, the label's width inset 2dp on each side, 24dp at least |
| Secondary indicator | 2dp, `primary`, the tab's full width |
| Container | `surface`; `--mtrl-tabs-container-color` changes it |
| Divider | 1dp `outline-variant`, inside the row's height |
| Scrollable edge | 52dp before the first tab and after the last |
| States | An inactive tab turns `on-surface` on hover, focus and press, over an `on-surface` layer; a press on a primary tab is `primary`, drawn by the ripple |
| Motion | The indicator moves on the default spatial spring |
