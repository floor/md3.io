---
created: 2026-12-23
updated: 2026-12-23
status: draft
description: What material's components do for accessibility, what stays the app's, how it is checked and what is still open.
lead: Accessible by default where a component can be; honest about where it can't.
---

<!-- M3's rules on this page come from m3.material.io's foundations, read 2026-12-23 in the copy of the 2026-12-17
     revision: designing/structure, designing/flow, designing/elements, designing/color-contrast, writing/text-resizing,
     overview/assistive-technology. What the library does comes from a source review of material at 5d01eb882 on
     2026-12-23 (reading the code and its tests, not a new browser or screen reader run) and from material's
     ACCESSIBILITY.md. -->

# Accessibility

`material` targets [WCAG 2.2 Level AA](https://www.w3.org/TR/WCAG22/) **for its components**. A page conforms or not
as a whole: its content, its colours, its headings and how it puts the components together are the app's. This page
says what the components take care of, what they leave to you, how they are checked, and what is still open.

M3's accessibility guidance is in its [foundations](https://m3.material.io/foundations/designing/overview). The
library follows it for each component's design and interaction.

## What the components do

### Names, roles and states

Each control has the role the platform knows, built on a native element where there is one (a radio is a native
radio input). Checked, selected, expanded, disabled and required states are exposed to assistive technology.

M3 asks for every control to have a label, and for the label not to repeat the role: "Search", not "Search button"
([Elements](https://m3.material.io/foundations/designing/elements)). A control with a text label is named by it. An
icon button has no text, so **give it a label**:

```typescript
import createIconButton from 'material/components/icon-button';
import 'material/styles/base';
import 'material/styles/icon-button';

const search = createIconButton({ icon: '<svg viewBox="0 0 24 24"><path d="M9.5 3a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z"/></svg>', ariaLabel: 'Search' });
document.body.append(search.element);
```

A named control hides its decorative SVG from assistive technology, and exposes its name, role and state
([WCAG 2.2, 4.1.2](https://www.w3.org/TR/WCAG22/#name-role-value)). A text field ties its supporting text and its error to the input, so both
are read with it ([1.3.1](https://www.w3.org/TR/WCAG22/#info-and-relationships), [3.3.1](https://www.w3.org/TR/WCAG22/#error-identification),
[3.3.2](https://www.w3.org/TR/WCAG22/#labels-or-instructions)). The error's words, and saying which field it is about, are yours.

### Focus

Focus shows as a 3px ring in the secondary colour, 2px outside the control; a menu item draws it inside, where the
menu would clip it. It shows for the keyboard (`:focus-visible`), not for a click.

M3 asks that a dialog take focus when it opens and give it back to what opened it when it closes
([Flow](https://m3.material.io/foundations/designing/flow)). The dialog, the modal drawer and the bottom and side
sheets do: focus moves inside, Tab and Shift+Tab stay in the open surface, Escape dismisses, and focus returns to
the opener. A closed surface leaves the tab order.

### Keyboard

M3 asks that every task can be done without a mouse, with Tab, the arrows and the usual keys
([Flow](https://m3.material.io/foundations/designing/flow)). Tab moves between components; inside a group, one stop
and the arrows move between its parts:

| Component | Keys |
|---|---|
| Toolbar | One stop. The arrows move along the toolbar, Home and End to its ends. A text field in it keeps its own arrows. |
| Tabs | Left and Right, in the page's direction, wrapping over enabled tabs. Home and End. |
| Chips | One stop for the set. The arrows move across chips and their remove actions, Home and End; Enter or Space acts. |
| Segmented button | Left and Right in the page's direction, without wrapping. |
| Navigation bar, rail, drawer | Each destination is a stop. The arrows wrap, Home and End jump. The drawer opens and closes sections with Left and Right. |
| Menu | The arrows, typing a name, Home and End. Escape leaves a submenu, Tab closes. |
| Select | Focus stays on the field. The arrows, Home, End and typing move over enabled options. Enter or Space chooses, Escape closes. |
| Search and suggestions | The arrows move through suggestions. Enter chooses or searches, Escape clears or closes. |
| Slider | The arrows in the track's direction, Page Up and Down for big steps, Home and End. |
| Date picker | The arrows by day and week, Home and End in the week, Enter chooses. |
| Time picker | The dial's arrows wrap over the values, Enter or Space chooses. |
| Carousel | The arrows along the strip. Up and Down leave a horizontal strip. |
| Scaffold handle | The arrows resize the pane, with Shift in bigger steps. Home and End to the limits, Enter collapses and restores. |
| Dialog, drawer, sheets | Focus stays inside while open. Escape closes, focus returns. |

An actionable snackbar is reached with F8 while it shows; the app can choose another key or none.

### Announcements

A snackbar is a status message: it is read without taking focus
([WCAG 2.2, 4.1.3](https://www.w3.org/TR/WCAG22/#status-messages)). A text field's error is announced when it appears, and is text, not only a
colour ([1.4.1](https://www.w3.org/TR/WCAG22/#use-of-color)). A progress indicator is a labelled range with its value, without a value while indeterminate. Progress is
not read at every step: announce what matters, such as done or failed, in your own message.

### Targets

M3 asks for touch targets of at least 48 × 48dp, counting the padding around a small icon
([Structure](https://m3.material.io/foundations/designing/structure)). A component's target can be bigger than what
it draws: a small icon button keeps a 48px target. Density changes what is drawn, 4px per step, and keeps the
targets where it can; [Grids and spacing](grids-spacing.md#density) has the rules.

**Coming in 3.23:** under a fine pointer, dense menu and select rows sit 36 to 38px apart, closer than M3's 48dp; on touch, or when the
pointer is unknown, they keep 48px. That is a trade-off for mouse-driven apps, and an app can choose touch targets
everywhere ([Grids and spacing](grids-spacing.md#density)).

### Contrast and preferences

M3 asks for 4.5:1 for small text, 3:1 for large text and graphics, and 3:1 between a control's container and its
background when it sits among others ([Color contrast](https://m3.material.io/foundations/designing/color-contrast)).
The themes' colour pairs are tested at 4.5:1 in light and dark, and at 7:1 in high contrast. What a page puts behind a
component (an image, a custom colour, a layer) changes the real contrast: check it on the page.

- **Higher contrast.** `data-theme-contrast="medium"` or `"high"` on the root chooses a contrast; without it,
  `prefers-contrast: more` chooses high.
- **Beyond colour.** The library's rule is that a state pairs its colour with another cue, a checkmark or text, and
  that controls stay distinguishable ([WCAG 2.2, 1.4.1](https://www.w3.org/TR/WCAG22/#use-of-color), [1.4.11](https://www.w3.org/TR/WCAG22/#non-text-contrast)); it is
  checked in high contrast and forced colours.
- **Forced colours.** Under Windows' contrast themes (`forced-colors: active`) the components paint with the system's
  colours, and draw their edges with them where a background no longer shows.
- **Reduced motion.** Under `prefers-reduced-motion` movement is cut down, and fades can stay; scrolling and the
  progress indicator's wave follow it too. The result and the control's state stay the same without the animation.
  This is the library's own rule: WCAG's criterion for it ([2.3.3](https://www.w3.org/TR/WCAG22/#animation-from-interactions)) is AAA, beyond
  the AA target, so it isn't claimed as conformance.

### Right-to-left

The components follow the nearest `dir`, mirror what M3 mirrors and keep what it keeps.
[Right-to-left](rtl.md) has the details.

### Before scripts run

A server-rendered component is drawn and readable before its script runs, with its names and roles in place, and
keeps focus and what was typed when it upgrades. It is not operable before then: a form, a menu or a dialog needs its
script. Where a task must work without scripts, give it a native link or form. [Server rendering](server-rendering.md)
explains what the server sends.

## What stays the app's

The components can't know the page. These are yours:

- **The page's structure.** Landmarks and headings, as M3 asks
  ([Structure](https://m3.material.io/foundations/designing/structure)): one `main`, a distinct label for each
  navigation region when there are several, a single `h1` for the page title, and headings in order without skipping
  a level. The scaffold labels its panes and moves focus out of a pane it hides.
- **Reading order.** The source order is the order a screen reader reads, whatever the layout shows.
- **Labels and images.** A label for each icon-only control, `alt` text for an image that carries information, and
  an empty `alt` for decoration. A card's image without `alt` is treated as decoration.
- **Words.** Errors that say how to fix them, and messages for what a progress indicator can't say.
- **Colours you add,** and the contrast of what you place behind components.
- **Text at 200%.** M3 asks for interfaces to work with text twice as large
  ([Text resizing](https://m3.material.io/foundations/writing/text-resizing)). The type scale can be resized, but the
  library has no general check of every component at 200% yet (below).

## How it is checked

- **In material:** keyboard navigation, focus containment and return in Chromium, Firefox and WebKit; text field
  labels, descriptions and errors in unit tests; names and checked states in Chromium's accessibility tree; contrast
  of the theme pairs; forced colours; reduced motion; right-to-left.
- **On this site:** each component's Accessibility tab is checked in a browser against its recorded names, roles,
  keys, states, focus, targets and contrast, in Chromium, and in Firefox and WebKit on demand.
- **Not yet:** results with screen readers, switch access, magnifiers and speech. We are testing those tools
  ourselves, task by task, and will publish what we find here with the device, the software and its version; they
  come from our own testing, not from a study with participants. The work is tracked in
  [#2146](https://github.com/floor/material/issues/2146). An accessibility tree shows names and roles; it doesn't show
  that a task works with a screen reader.

## Known issues

- A card with slotted actions can add extra tab stops ([#1847](https://github.com/floor/material/issues/1847)).
- An input chip's remove target is narrower than M3's 48dp: the tests ask for at least 48px high but only 34px wide
  ([#1343](https://github.com/floor/material/issues/1343)).
- No general check yet of text at 200%, long translated labels, and enlarged labels on touch and hold.

Report an accessibility problem with a **Bug report** in material's
[issue templates](https://github.com/floor/material/issues/new/choose): the material version, the component, the
browser and OS, the assistive technology and its version, and the steps. A security problem goes through the private
route in material's [SECURITY.md](https://github.com/floor/material/blob/main/SECURITY.md).

## Check an app

- Go through each task with the keyboard alone: Tab, Shift+Tab, the arrows, Enter, Space, Escape.
- Watch focus: always visible, never lost when something closes or disappears.
- Turn on a screen reader (VoiceOver, NVDA, TalkBack) and do the main tasks: open, choose, fix an error, wait, undo.
- Zoom the page to 200%, and raise the text size alone to 200%.
- Switch to high contrast, a Windows contrast theme and reduced motion.
- Switch to right-to-left.
