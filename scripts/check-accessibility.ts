// What an Accessibility page says (data/accessibility/*.json), checked on the page itself: its keys pressed, the tree
// the browser gives assistive technology, the focus ring, what can be pressed, and the contrast. `--all` runs it in
// Firefox and WebKit too; component names run those pages alone.
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, firefox, webkit, type Locator, type Page } from 'playwright';
import { handleRequest } from '../server';
import { accessibilityProblems, accessibilitySpec, type AccessibilityState } from '../src/server/accessibility';
import { auditFocus, focusFigure, focusGeometry } from './focus-markers';

const focusOnly = process.argv.includes('--focus-markers');
const captureFocus = process.argv.includes('--capture-focus');
const server = Bun.serve({ port: Number(process.env.CHECK_ACCESSIBILITY_PORT || 0), hostname: '127.0.0.1', fetch: handleRequest });
const base = new URL(process.env.CHECK_ACCESSIBILITY_URL || server.url);
const engines = process.argv.includes('--all') ? [chromium, firefox, webkit] : [chromium];
const asked = process.argv.slice(2).filter(argument => !argument.startsWith('--'));
const slugs = readdirSync(resolve(import.meta.dir, '../data/accessibility')).map(name => name.replace(/\.json$/, '')).filter(slug => !asked.length || asked.includes(slug));
const failures: string[] = [];
let checked = 0;
const expect = (ok: boolean, message: string) => { checked += 1; if (!ok) failures.push(message); };
const FIGURE = '[data-accessibility-figure]';
const DESKTOP = { width: 1280, height: 900 };
const NARROW = { width: 390, height: 667 };
const ROLES: Record<string, string> = { button: 'button', a: 'link', select: 'combobox', textarea: 'textbox', input: 'textbox' };

/** The focused control, through shadow roots, as a failure's message names it. */
const focused = (page: Page) => page.evaluate(roles => {
  let node = document.activeElement;
  while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;
  return node ? `${node.getAttribute('role') ?? roles[node.localName] ?? node.localName} "${node.getAttribute('aria-label') ?? node.textContent!.trim().slice(0, 40)}"` : 'nothing';
}, ROLES);
/** Whether a part has the focus, itself or as the option its control points at. */
const hasFocus = async (part: Locator) => await part.count() === 1 && part.evaluate(element => {
  let node = document.activeElement;
  while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;
  return node === element || (!!element.id && node?.getAttribute('aria-activedescendant') === element.id);
});
/** An attribute, or a property as text (`value`, `checked`). */
const stateOf = (part: Locator, name: string) => name === 'description' ? part.evaluate(element => (element.ariaDescribedByElements ?? [])
  .map(by => (by.textContent!.trim() || by.shadowRoot?.querySelector('[role="tooltip"]')?.textContent?.trim() || '')).join(' ')) : part.evaluate((element, key) => key in element && !key.startsWith('aria-') ? String((element as unknown as Record<string, unknown>)[key]) : element.getAttribute(key), name);

try {
  for (const slug of slugs) {
    const spec = accessibilitySpec(slug);
    for (const problem of spec ? accessibilityProblems(spec) : ['no such file']) failures.push(`data/accessibility/${slug}.json: ${problem}`);
  }
  for (const engine of failures.length ? [] : engines) {
    const browser = await engine.launch();
    // WebKit's Tab stops at every control with the system's setting only; Alt+Tab always does.
    const key = (name: string) => engine === webkit ? name.replace(/(^|\+)Tab$/, '$1Alt+Tab') : name;
    const check = async (slug: string) => {
      const spec = accessibilitySpec(slug)!;
      if (focusOnly && !spec.focus?.figures.length) return;
      const element = spec.element ?? `m-${slug}`;
      const at = (what: string) => `${engine.name()} ${slug}: ${what}`;
      const context = await browser.newContext({ viewport: DESKTOP, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.on('pageerror', error => failures.push(at(error.message)));
      if (focusOnly) {
        try {
          await auditFocus(page, base, slug, spec.focus!.figures, captureFocus, (width, mode, issues) => {
            for (const issue of issues) console.log(`focus ${slug} ${width}px ${mode}: ${issue}`);
            expect(issues.length === 0, at(`${width}px ${mode} focus markers: ${issues.join(' | ')}`));
          });
        } finally { await context.close(); }
        return;
      }
      const open = async () => {
        const ready = async () => {
          await page.goto(new URL(`components/${slug}/accessibility/`, base).href);
          await page.locator(`${FIGURE} .playground[data-playground-fitted]`).waitFor();
        };
        // A slow load is not the page's fault: once more.
        await ready().catch(ready);
        await page.locator(FIGURE).scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
      };
      // An open dialog or menu may be in the top layer, outside the figure: such a part says `"in": "page"`.
      const part = (name: string) => {
        const { role, name: label, in: place, hidden } = spec.parts[name]!;
        return (place === 'page' ? page.locator('body') : page.locator(FIGURE)).getByRole(role as 'button', { name: label, exact: true, includeHidden: hidden });
      };
      const press = async (keys: readonly string[]) => { for (const name of keys) { await page.keyboard.press(key(name)); await page.waitForTimeout(150); } };
      /** Puts the focus on a part as a reader would: from where its `reach` starts, with its keys. */
      const start = async (name: string) => {
        const { reach } = spec.parts[name]!;
        if (!reach) {
          await part(name).focus();
          if (!(await hasFocus(part(name)))) await walkTo(name);
          if (!(await hasFocus(part(name)))) throw new Error(`the probe's focus could not start on ${name}: ${await focused(page)}`);
        } else {
          await part(reach.from).focus();
          if (!(await hasFocus(part(reach.from)))) await walkTo(reach.from);
          if (!(await hasFocus(part(reach.from)))) throw new Error(`the probe's focus could not start on ${reach.from}: ${await focused(page)}`);
          // What the first key opens takes the focus a moment later (a menu after some 135 ms), and a key before that is
          // lost: the next one waits until the focus has left, or half a second where it stays, as in a combobox.
          for (const [index, name] of reach.press.entries()) {
            await press([name]);
            for (let waited = 0; index === 0 && reach.press.length > 1 && waited < 500 && await hasFocus(part(reach.from)); waited += 50) await page.waitForTimeout(50);
          }
          await part(name).waitFor();
          await page.waitForTimeout(150);
        }
      };
      /** WebKit keeps the focus off a component's inside until the reader tabs to it: walk from before the figure, as a reader does. */
      const walkTo = async (name: string) => {
        await page.locator(FIGURE).evaluate(figure => { const before = Object.assign(document.createElement('button'), { textContent: 'Before' }); figure.before(before); before.focus(); });
        for (let stops = 0; stops < 60 && !(await hasFocus(part(name))); stops += 1) await press(['Tab']);
      };
      const stateIs = async ({ part: name, of, is }: AccessibilityState, what: string) => {
        const now = await stateOf(part(name), of);
        expect(now === is, at(`${what}: ${name}'s ${of} is ${now}, not ${is}`));
      };
      // An empty component can retain its role while a max-content row gives it no width.
      if (spec.figure.content?.template === 'element-row') {
        for (const width of [1440, 390]) {
          await page.setViewportSize({ width, height: 900 });
          await open();
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(900);
          const sizes = await page.locator(`${FIGURE} .playground__set--row > ${element}`).evaluateAll(hosts => hosts.map((host, index) => {
            const root = (host as HTMLElement & { component?: { element: HTMLElement } }).component?.element ?? host;
            const hidden = [host, root].some(node => {
              const style = getComputedStyle(node);
              return style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse';
            });
            return { index, hidden, width: root.getBoundingClientRect().width };
          }));
          const elements = spec.figure.content.elements;
          expect(Array.isArray(elements) && sizes.length === elements.length, at(`${width}px row: ${sizes.length} elements measured`));
          for (const size of sizes) {
            // A zero-count badge is deliberately display:none; zero width alone is never an exemption.
            if (!size.hidden) expect(size.width > 0, at(`${width}px row element ${size.index + 1}: width ${size.width}px`));
          }
          if (process.argv.includes('--ratios')) console.log(`${slug} ${width}px row widths ${sizes.map(size => size.hidden ? 'hidden' : size.width.toFixed(2)).join(', ')}`);
        }
        await page.setViewportSize({ width: 1280, height: 900 });
      }
      // Closed, or at rest, Tab goes through the component and on: no reader is kept in it.
      await open();
      const inFigure = () => page.evaluate(figure => !!document.activeElement?.closest(figure), FIGURE);
      await page.locator(FIGURE).evaluate(figure => { const before = Object.assign(document.createElement('button'), { textContent: 'Before' }); figure.before(before); before.focus(); });
      await press(['Tab']);
      let stops = 0;
      while (await inFigure() && stops < 80) { await press(['Tab']); stops += 1; }
      expect(stops < 80, at(`Tab does not leave it: ${await focused(page)}`));
      for (const { name, root, after, attributes, tree: said } of spec.readers.trees) {
        await open();
        if (attributes) {
          await page.evaluate(({ figure, element, attributes }) => {
            const host = document.querySelector(`${figure} ${element}`)!;
            for (const [attribute, value] of Object.entries(attributes)) { if (value === null) host.removeAttribute(attribute); else host.setAttribute(attribute, value); }
          }, { figure: FIGURE, element, attributes });
          await page.waitForTimeout(300);
        }
        if (after) await start(after);
        // From a part of the component: a snapshot of its host also lists the host's light text, which the browser's tree has not.
        const tree = (await part(root).first().ariaSnapshot()).trim();
        expect(tree === said, at(`its ${name} is\n${tree}\nand not\n${said}`));
      }
      for (const row of spec.keyboard.rows) {
        for (const check of row.checks) {
          const what = `${row.on}: ${check.press.join(', ')}`;
          // Each from the page as it loads: a check leaves no state to the next.
          await open();
          await start(check.from);
          expect(await hasFocus(part(check.from)), at(`${what}: the focus starts on ${await focused(page)}, not ${check.from}`));
          if (check.event) await page.evaluate(({ figure, element, event }) => {
            const log = window as unknown as { eventHosts: string[] };
            log.eventHosts = [];
            document.querySelectorAll(`${figure} ${element}`).forEach((host, index) => {
              host.addEventListener(event, () => log.eventHosts.push(host.id || `${host.localName} ${index + 1}`), { once: true });
            });
          }, { figure: FIGURE, element, event: check.event });
          await press(check.press);
          if (check.event) {
            const hosts = await page.evaluate(() => (window as unknown as { eventHosts: string[] }).eventHosts);
            expect(hosts.length === 1, at(`${what}: ${check.event} reached ${hosts.length} hosts, expected one${hosts.length ? ` (${hosts.join(', ')})` : ''}`));
          }
          if (check.focus) expect(await hasFocus(part(check.focus)), at(`${what}: the focus is on ${await focused(page)}, not ${check.focus}`));
          if (check.leaves) expect(!(await part(check.leaves).evaluate(element => element.contains(document.activeElement))), at(`${what}: the focus is still in ${check.leaves}: ${await focused(page)}`));
          if (check.gone) {
            // What closes fades out first (search's list, some 165 ms after the key): half a second to be gone.
            const there = () => part(check.gone!).isVisible().catch(() => false);
            for (let waited = 0; waited < 500 && await there(); waited += 50) await page.waitForTimeout(50);
            expect(!(await there()), at(`${what}: ${check.gone} is still there`));
          }
          for (const state of check.states ?? []) await stateIs(state, what);
        }
      }
      if (spec.focus) {
        await open();
        if (spec.focus.ring) {
          const { part: name, on, pseudo, border, width, offset } = spec.focus.ring;
          await start(name);
          // A key, so the browser shows the ring.
          await page.keyboard.press('Shift');
          await page.waitForTimeout(300);
          const ring = await part(name).evaluate((control, [selector, pseudo, border]) => {
            const style = getComputedStyle(selector ? (control.getRootNode() as ParentNode).querySelector(selector)! : control, pseudo);
            return border ? `${style.borderTopStyle} ${style.borderTopWidth} 0px` : `${style.outlineStyle} ${style.outlineWidth} ${style.outlineOffset}`;
          }, [on ?? '', pseudo, border ? 'border' : ''] as const);
          expect(ring === `solid ${width} ${offset}`, at(`the ring is ${ring}, not solid ${width} ${offset}`));
        }
        if (spec.focus.figures.length) {
          const figure = await focusFigure(page, spec.focus.figures);
          for (const problem of await focusGeometry(figure)) expect(false, at(problem));
          for (const [index, { name, stops, start, passive }] of spec.focus.figures.entries()) {
            const value = figure.locator('.marks__value').nth(index);
            const numbers = (await figure.locator(`.marks__number[data-marks-value="${index}"]`).allTextContents()).join();
            const said = Array.from({ length: stops }, (_, step) => step + 1).join();
            expect(numbers === said, at(`${name}: the focus numbers are ${numbers}, not ${said}`));
            if (start) expect(await value.getAttribute('data-marks-start-found') !== null, at(`${name}: no focus control matches ${start}`));
            if (passive) expect(await value.locator('.marks__surface[inert]').count() === 1, at(`${name}: the diagram is in the Tab order`));
          }
        }
      }
      if (spec.targets) {
        const sizes: [width: number, height: number][] = [];
        if (spec.targets.figures.length) {
          await open();
          const figure = page.locator('[data-marks="targets"]');
          await figure.scrollIntoViewIfNeeded();
          await figure.locator('.marks__size').first().waitFor();
          await page.waitForTimeout(300);
          for (const [index, { name, stops, passive }] of spec.targets.figures.entries()) {
            const measured = await figure.locator(`.marks__target[data-marks-value="${index}"]`).evaluateAll(targets =>
              targets.map(target => {
                const { width, height } = (target as HTMLElement).style;
                return [parseFloat(width), parseFloat(height)] as [number, number];
              }));
            expect(measured.length === stops, at(`${name}: ${measured.length} drawn targets, not ${stops}`));
            if (passive) expect(await figure.locator('.marks__value').nth(index).locator('.marks__surface[inert]').count() === 1, at(`${name}: the diagram is in the Tab order`));
            sizes.push(...measured);
          }
          await page.setViewportSize(NARROW);
          const height = await figure.evaluate(element => element.getBoundingClientRect().height);
          if (height > NARROW.height) {
            const labels = figure.locator('.marks__size');
            const total = spec.targets.figures.reduce((sum, { stops }) => sum + stops, 0);
            // Keep each stretch of the figure clear of the sticky header and phone navigation.
            const end = Math.ceil(height - NARROW.height + 208);
            const stops = Array.from({ length: Math.ceil(end / 160) }, (_, index) => index * 160).concat(end);
            const readAt = (offset: number) => figure.evaluate(async (element, distance) => {
              window.scrollBy({ top: element.getBoundingClientRect().top + distance - 128, behavior: 'instant' });
              await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
            }, offset);
            for (const positions of [stops, [...stops].reverse()]) {
              await open();
              let previous = 0;
              for (const [index, position] of positions.entries()) {
                await readAt(position);
                if (!index) await labels.first().waitFor({ state: 'attached' });
                const measured = await labels.allTextContents();
                expect(measured.length >= previous && measured.every(size => !size.split(' × ').some(value => Number(value) === 0)),
                  at(`narrow targets at ${position}px: ${measured.join(', ')} (previously ${previous} targets)`));
                previous = measured.length;
              }
              expect(previous === total, at(`narrow targets scrolling ${positions === stops ? 'down' : 'up'}: ${previous} drawn, expected ${total}`));
            }
          }
          await page.setViewportSize(DESKTOP);
        }
        for (const name of spec.targets.parts ?? []) {
          await open();
          const { reach } = spec.parts[name]!;
          // A part an overlay carries is reached by its keys first; then the honest
          // target is met as a pointer meets it: nothing in the figure focused, settled.
          if (reach) { await part(reach.from).focus(); await press(reach.press); await part(name).waitFor(); }
          // An overlay closes when the focus leaves what opened it.
          else await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
          await page.waitForTimeout(600);
          sizes.push(await part(name).evaluate(element => {
            // A native input that takes no room is pressed through its label (a radio).
            const control = !element.getBoundingClientRect().width && (element as HTMLInputElement).labels?.[0] || element;
            const box = control.getBoundingClientRect();
            const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
            const answers = (px: number, py: number) => {
              let hit = document.elementFromPoint(px, py);
              while (hit?.shadowRoot) { const deeper = hit.shadowRoot.elementFromPoint(px, py); if (!deeper || deeper === hit) break; hit = deeper; }
              // In the flattened tree, as the page's own figures measure (src/client/catalog/marks.ts).
              for (let node: Element | null = hit; node; node = node.assignedSlot ?? node.parentElement) if (node === control) return true;
              const root = control.getRootNode();
              return root instanceof ShadowRoot && hit === root.host && root.elementsFromPoint(px, py).includes(control);
            };
            const reach = (dx: number, dy: number) => { let far = 0; while (far < 200 && answers(x + dx * (far + 0.5), y + dy * (far + 0.5))) far += 0.5; return far; };
            return [reach(-1, 0) + reach(1, 0), reach(0, -1) + reach(0, 1)] as [number, number];
          }));
        }
        if (process.argv.includes('--ratios')) console.log(`${slug} targets ${sizes.map(size => size.join(' × ')).join(', ')}`);
        // A figure's controls come first, in order; a figure may have a least of its own (a compact field).
        const leasts = spec.targets.figures.flatMap(({ stops, least }) => Array<number>(stops).fill(least ?? spec.targets!.least));
        for (const [index, [width, height]] of sizes.entries()) {
          const least = leasts[index] ?? spec.targets.least;
          // In the 2026-12-01 comparison every deficit was 1px or less, mostly
          // half-pixel steps in Firefox's hit test. Allow 1px for the ruler's precision.
          expect(Math.min(width, height) >= least - 1, at(`target ${index + 1} is ${width} × ${height}px, expected at least ${least - 1}px on both axes with the 1px allowance`));
        }
        const said = spec.targets.figures.reduce((sum, { stops }) => sum + stops, spec.targets.parts?.length ?? 0);
        expect(sizes.length === said, at(`${sizes.length} targets are measured, not ${said}`));
      }
      if (spec.display.contrast) {
        await open();
        const contrast = spec.display.contrast;
        const { least, variants } = contrast;
        for (const mode of ['light', 'dark']) {
          for (const asked of variants ?? ['']) {
            const set: { name: string; attributes: Record<string, string | null>; part?: string; on?: string } = typeof asked === 'string' ? { name: asked, attributes: asked ? { variant: asked } : {} } : asked;
            const { name: variant, attributes } = set;
            const name = set.part ?? contrast.part;
            const on = set.on ?? contrast.on;
            // Each from the page as it loads, so an overlay opens in its own variant.
            await open();
            await page.evaluate(({ figure, element, mode, attributes }) => {
              document.documentElement.dataset.theme = 'baseline';
              document.documentElement.dataset.themeMode = mode;
              const host = document.querySelector(`${figure} ${element}`)!;
              for (const [attribute, value] of Object.entries(attributes)) { if (value === null) host.removeAttribute(attribute); else host.setAttribute(attribute, value); }
            }, { figure: FIGURE, element, mode, attributes });
            if (spec.parts[name]!.reach || contrast.focused) await start(name);
            const measured = part(name).first();
            if (!contrast.focused && await hasFocus(measured)) await measured.evaluate(control => {
              let active = control.ownerDocument.activeElement;
              while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
              if (active instanceof HTMLElement) active.blur();
            });
            await page.waitForTimeout(500);
            expect(await hasFocus(measured) === (contrast.focused ?? false), at(`${variant || name}, ${mode}: unexpected focus state during the contrast measurement`));
            const ratio = await measured.evaluate((control, selector) => {
              const paint = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
              // What is painted: the text's color over every background behind it, from the page up.
              type Layer = [color: string, alpha: number];
              const behind: Layer[] = [];
              const text = selector ? control.querySelector(selector) ?? (control.getRootNode() as ParentNode).querySelector(selector)! : control;
              for (let node: Element | null = text; node; node = node.assignedSlot ?? node.parentElement ?? ((node.getRootNode() as ShadowRoot).host ?? null)) {
                // Its own background, then the state layers it paints over itself: hover, focus and pressed are pseudo-elements.
                const box = node.getBoundingClientRect();
                const over: Layer[] = (['::before', '::after'] as const).flatMap(pseudo => {
                  const layer = getComputedStyle(node!, pseudo);
                  const covers = parseFloat(layer.width) >= box.width * 0.9 && parseFloat(layer.height) >= box.height * 0.9;
                  return layer.content !== 'none' && layer.position === 'absolute' && layer.visibility === 'visible' && covers ? [[layer.backgroundColor, Number(layer.opacity)] as Layer] : [];
                });
                behind.unshift([getComputedStyle(node).backgroundColor, 1], ...over);
              }
              const light = (...colors: Layer[]) => {
                paint.clearRect(0, 0, 1, 1);
                for (const [color, alpha] of [['#fff', 1] as Layer, ...colors]) { paint.globalAlpha = alpha; paint.fillStyle = color; paint.fillRect(0, 0, 1, 1); }
                const [r, g, b] = [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3).map(value => { const share = value / 255; return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4; });
                return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
              };
              const [a, b] = [light(...behind, [getComputedStyle(text).color, 1]), light(...behind)].sort((x, y) => y - x);
              return (a! + 0.05) / (b! + 0.05);
            }, on ?? '');
            expect(ratio >= least, at(`${variant || name}, ${mode}: the text has ${ratio.toFixed(2)}:1`));
            if (process.argv.includes('--ratios')) console.log(`${slug} ${variant} ${mode} ${ratio.toFixed(2)}`);
          }
        }
      }
      await context.close();
    };
    // Several pages at a time, each in its own context; one that breaks is a failure of its own, not the end of the run.
    const waiting = [...slugs];
    const worker = async () => {
      for (let slug = waiting.shift(); slug; slug = waiting.shift()) {
        try { await check(slug); } catch (error) { failures.push(`${engine.name()} ${slug}: stopped: ${String(error).split('\n').slice(0, 3).join(' ').slice(0, 220)}`); }
        if (process.argv.includes('--all')) console.log(`${engine.name()} ${slug}: ${failures.filter(failure => failure.startsWith(`${engine.name()} ${slug}: `)).map(failure => failure.split("\n")[0]).join(" | ") || "pass"}`);
      }
    };
    await Promise.all(Array.from({ length: process.argv.includes('--all') || focusOnly && process.env.CI ? 3 : 1 }, worker));
    await browser.close();
  }
} finally {
  server.stop(true);
}
console.log(`accessibility: ${slugs.length} page${slugs.length === 1 ? '' : 's'}, ${engines.map(engine => engine.name()).join(', ')}, ${checked} checks, ${failures.length} failures`);
for (const failure of failures) console.error(failure);
process.exit(failures.length ? 1 : 0);
