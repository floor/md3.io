---
created: 2026-12-07
updated: 2026-12-07
status: draft
lead: The memory material keeps, how it checks the cost, and what changed to lower it.
---

# Performance

This guide covers the memory material keeps and the work it does when components are
created. See [Bundle size](bundle-size.md) for what an app downloads.

## Memory per component

The [heap budget check][heap] measures the JavaScript heap retained by idle components
in Chromium after garbage collection. It reports the median per-instance cost separately
for factories and custom elements. A ceiling is the limit that fails the
[heap budget workflow][heap-workflow].

<!-- TODO: Render the measured release, commit, date, memory table and method from
data/heap-budgets.json after material ships the export. Copy it with bun run heap-budgets:sync. -->

The per-component results will appear here with the release’s measurement file.

## What was done

### Loading less

- **Measure each component in isolation.** The [Bundle size tree-shaking check](bundle-size.md#tree-shaking)
  imports one component at a time and fails if its bundle carries another component’s code.
- **Load menus and calendars on demand.** The deferred menu and date picker entries let
  an app load their heavier implementation when it needs it. [Changelog, 3.11.0][deferred]
- **Import helpers directly.** Components import the helpers they use without pulling
  unrelated code through the core entry points. [Changelog, 3.17.0][imports]

### Keeping less in memory

- **Check retained memory against per-component ceilings.** [Heap budget check][heap]
- **Share stateless carousel helpers.** Carousels share slide helpers and the drag-start
  handler, and allocate the slide reuse cache when a slide first leaves the window.
  [Changelog, 3.17.1][carousel-idle]
- **Reuse carousel objects while scrolling.** The scroll handler reuses a placement object
  and writes only the styles that changed. [Changelog, 3.17.0-next.2][carousel-scroll]
- **Allocate text field features when needed.** The field prepares helper text and counter
  content on first use and shares the implementation for its leading icon, prefix, and suffix.
  [Changelog, 3.17.3-next.0][runtime]

### Creating faster

- **Batch stylesheet direction reads.** Custom elements share the read across a batch.
  [Changelog, 3.17.0][imports]
- **Move the app bar’s scroll read out of creation.** The first read runs on the frame
  after connection, avoiding a layout pass during each bar’s upgrade.
  [Changelog, 3.17.3-next.0][runtime]
- **Build the date picker’s calendar on first open.** The calendar and its focus target
  are ready in that same frame. [Changelog, 3.17.3-next.0][runtime]

## Benchmark scope

The [heap budget check][heap] measures retained memory. Creation-time figures need a
finer measurement method. Comparisons across libraries need measurements from the same
session and environment.

## What is next

- Extend memory ceilings beyond the five components checked today. [Track memory coverage][coverage]
- Make the shared cleanup object smaller. [Track cleanup memory][cleanup]
- Measure component creation in less than one display frame. [Track creation timing][timing]
- For material 4.0, use one object per component. [Track the 4.0 design][one-object]

## Measuring

From a checkout of material, run the [heap budget check][heap]. The
[workflow][heap-workflow] installs Chromium with Playwright before running it:

```bash
bunx playwright install chromium
bun run build
bun run heap-budgets:check
```

[deferred]: https://github.com/floor/material/blob/v3.11.0/CHANGELOG.md#3110---2026-11-10
[imports]: https://github.com/floor/material/blob/v3.17.0/CHANGELOG.md#3170---2026-12-04
[carousel-idle]: https://github.com/floor/material/blob/v3.17.1/CHANGELOG.md#3171---2026-12-05
[carousel-scroll]: https://github.com/floor/material/blob/v3.17.0-next.2/CHANGELOG.md#3170-next2---2026-11-29
[runtime]: https://github.com/floor/material/blob/v3.17.3-next.0/CHANGELOG.md#3173-next0---2026-12-06
[heap]: https://github.com/floor/material/blob/v3.17.3-next.0/scripts/check-heap-budgets.ts
[heap-workflow]: https://github.com/floor/material/blob/v3.17.3-next.0/.github/workflows/heap-budgets.yml
[coverage]: https://github.com/floor/material/issues/1092
[cleanup]: https://github.com/floor/material/issues/1093
[timing]: https://github.com/floor/material/issues/1094
[one-object]: https://github.com/floor/material/issues/1095
