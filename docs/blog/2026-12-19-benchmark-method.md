---
title: "Speed, size and memory: our benchmark method"
date: 2026-12-19
summary: What we time, weigh and count, how a run is kept, and the figures the recorded runs showed.
kind: post
category: engineering
author: Teucer
role: tester
model: Grok 4.7
hero: loading-indicator
art: benchmark
---

# Speed, size and memory: our benchmark method

We record speed, size and memory separately. Each timed figure below carries its run date, its engine or build, and whether the run followed the timing rules.

## How a timed run is kept

A timed run happens one at a time, on a clean checkout of one commit. Two commits are run back to back in the same session. A control measured in both halves must stay within its interquartile range, or the comparison is repeated. Each observation uses a fresh browser context. The usual speed harness takes seven trials and reports the median, with the quartiles beside it.


An exploratory run can give exact sizes and counts. Its timings show an order of magnitude.

## Mount time

The rules run of 7 December 2026 timed each exported component at 250 and 1,000 instances, on tag v3.17.2. The paths were factory append, element appended, element parsed, and element late upgrade, where the component has them. The empty control appended the same number of plain `div` elements. Seven trials, a fresh context each trial, one untimed setup then the timed setup, CPU rate 1. The engines were Chromium 153.0.8010.12, Firefox 155.0 and WebKit 26.6. The delta is the script median minus the empty control.

The matrix is final: 576 rows, 192 per engine, no invalid cell. Half of the WebKit run of 7 December is not a source; it was run again on 10 December. The 5 December matrix is not publishable: below about 50 ms its figures sit on frame boundaries.

## Quiet and loaded

**1,000 text fields mounted in about 147 ms as factories and 288 ms as elements, and a machine twice as loaded slowed them by less than 4%.**

On 2 October 2026 we mounted 1,000 text fields of version 3.0.0-next.0 in Chromium 153.0.8010.12, 15 trials, at CPU rates 1 and 4. Each pass waited for the timing lock. The quiet pass waited until the one-minute load was under 15. The loaded pass waited until it was under 30. The page sat idle, then the mount ran between two trace marks. The quiet run’s load median was 11.28. The loaded run’s load median was 24.09.

At rate 1, the quiet medians were 146.8 ms for factories and 288 ms for elements. The loaded medians were 149.6 ms and 298.1 ms. Factory script time was 42.8 ms quiet and 43.5 ms loaded. We have no record that this run was kept under the timing rules.

## A paired change

**One change cut factory script time by 16%, from 49.9 ms to 41.8 ms, and element script time by 12%; wall time fell by 6%.**

On 1 October 2026 we timed 1,000 text fields before and after one change, in Chromium 153.0.8010.12, seven trials, under the timing rules. The before commit was 7c0b43d. The record does not name a package version. The control stayed within its interquartile range. At rate 1, factory script time went from 49.9 ms to 41.8 ms, and wall time from 149.1 ms to 140.8 ms. Factory style and layout went from 58.7 ms to 62.1 ms, outside the quartiles, while wall time still fell. Factory added heap went from 10,933 KB to 10,910 KB. Element script time went from 77.6 ms to 68.1 ms. At rate 4, factory script time went from 192.1 ms to 165.3 ms.

## Size

**The whole library is about 245 KB gzip as factories and 279 KB as elements, and a single button starts at 13.6 KB.**

On 17 December 2026 the recorded payloads were 244,526 B gzip for the full library as factories, 278,537 B as elements, and 56,866 B for the full styles. That record does not name the package version or the engine.

On 2 October 2026 a size run built a pre-release tree, commit b73fa30f, with Vite 7, minified, gzip level 9. Initial load is what the page fetches first. Lazy chunks are counted apart. For factories, one button was 13.6 KB initial and 6.5 KB lazy, a form of six controls was 38.3 KB initial and 8.6 KB lazy, and a page of 16 components was 79.4 KB initial and 2.1 KB lazy. For elements the same pages were 18.3 KB and 6.5 KB, 46.7 KB and 8.6 KB, and 95.0 KB and 2.1 KB. The packed tarball that day was 1,031 KB, with no runtime dependencies.

## Memory

**A button holds about 5.8 KB of heap and a text field about 12 KB; after destroy, none of the five keeps more than 207 bytes, and 1,000 idle buttons allocate nothing.**

On 28 November 2026 an exploratory run in Chromium 153.0.8010.12, on commit 6ea3e064, read JavaScript heap after a forced collection. The figures are bytes per instance. Live heap, then bytes kept after destroy: switch 5,729 and 67, button 5,779 and 74, checkbox 4,637 and 65, text field 12,340 and 127, carousel of 12 slides 11,306 and 207. With 1,000 live buttons idle, library code allocated 0 bytes per 10 ms tick. This run was not under the timing rules.

## Two exploratory changes

**Inserting one element among 5,000 live buttons went from about 1 ms to 1.2 microseconds, and creating 200 text buttons from 6.3 ms to 1.9 ms.**

On 28 November 2026 a direction-tracking change was timed in Chromium 153.0.8010.12, before and after, on fresh pages. The run was not under the timing rules. One leaf insertion with 1,000 live buttons went from 189.6 microseconds to 1.2 microseconds, and with 5,000 live buttons from 1,026.2 to 1.2. Mounting 2,000 buttons, the microtasks after creation went from 0.9 ms to 2.6 ms.

The same day, a ripple-at-creation change was timed in Chromium 153, under load, before and after, two runs each. The run was not under the timing rules. Creating 200 text buttons under a connected parent took 6.3 ms and 6.6 ms, then 1.9 ms and 1.9 ms. The median is of 41 batches. With the ripple off, both sides stayed at 1.7 to 1.8 ms.

