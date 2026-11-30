// What an Accessibility page says (data/accessibility/*.json), checked on the page itself: its keys pressed, the tree
// the browser gives assistive technology, the focus ring, what can be pressed, and the contrast. `--all` runs it in
// Firefox and WebKit too.
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, firefox, webkit, type Page } from 'playwright';
import { handleRequest } from '../server';
import { accessibilitySpec } from '../src/server/accessibility';

const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const engines = process.argv.includes('--all') ? [chromium, firefox, webkit] : [chromium];
const slugs = readdirSync(resolve(import.meta.dir, '../data/accessibility')).map(name => name.replace(/\.json$/, ''));
const failures: string[] = [];
let checked = 0;
const expect = (ok: boolean, message: string) => { checked += 1; if (!ok) failures.push(message); };
const FIGURE = '[data-accessibility-figure]';

/** The focused control, through shadow roots: its role and its name. */
const focused = (page: Page) => page.evaluate(() => {
  let node = document.activeElement;
  while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;
  return node ? { role: node.getAttribute('role') ?? node.localName, name: node.getAttribute('aria-label') ?? node.textContent!.trim() } : null;
});

try {
  for (const engine of engines) {
    const browser = await engine.launch();
    // WebKit's Tab stops at every control with the system's setting only; Alt+Tab always does.
    const key = (name: string) => engine === webkit && name === 'Tab' ? 'Alt+Tab' : name;
    for (const slug of slugs) {
      const spec = accessibilitySpec(slug)!;
      const at = (what: string) => `${engine.name()} ${slug}: ${what}`;
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.on('pageerror', error => failures.push(at(error.message)));
      const open = async () => {
        await page.goto(`${server.url}components/${slug}/accessibility/`);
        await page.locator(`${FIGURE} .playground[data-playground-fitted]`).waitFor();
        await page.locator(FIGURE).scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
      };
      const part = (name: string) => page.locator(FIGURE).getByRole(spec.parts[name]!.role as 'button', { name: spec.parts[name]!.name, exact: true });
      const is = async (name: string) => { const now = await focused(page); return now?.role === spec.parts[name]!.role && now.name === spec.parts[name]!.name; };
      /** Puts the focus on a part as a reader would: a closed menu's item through the button that opens it. */
      const start = async (name: string) => {
        await page.keyboard.press('Escape');
        if (spec.parts[name]!.role !== 'menuitem') { await part(name).focus(); return; }
        await part('trailing').focus();
        await page.keyboard.press('Enter');
        await part(name).waitFor();
        await page.waitForTimeout(150);
      };

      await open();
      // From the component's own root: a snapshot of the host also lists its light children's text, which the browser's tree has not.
      const tree = async () => (await page.locator(`${FIGURE} m-${slug}`).getByRole(spec.readers.root as 'group').first().ariaSnapshot()).trim();
      expect((await tree()) === spec.readers.closed, at(`its tree is\n${await tree()}\nand not\n${spec.readers.closed}`));
      for (const row of spec.keyboard.rows) {
        for (const check of row.checks) {
          const what = `${row.on}: ${check.press.join(', ')}`;
          await start(check.from);
          expect(await is(check.from), at(`${what}: the focus does not start on ${check.from}: ${JSON.stringify(await focused(page))}`));
          await page.evaluate(({ figure, slug, event }) => {
            const seen = window as unknown as { seen: number };
            seen.seen = 0;
            if (event) document.querySelector(`${figure} m-${slug}`)!.addEventListener(event, () => { seen.seen += 1; }, { once: true });
          }, { figure: FIGURE, slug, event: check.event });
          for (const press of check.press) { await page.keyboard.press(key(press)); await page.waitForTimeout(150); }
          if (check.event) expect(await page.evaluate(() => (window as unknown as { seen: number }).seen) === 1, at(`${what}: no ${check.event}`));
          if (check.focus) expect(await is(check.focus), at(`${what}: the focus is on ${JSON.stringify(await focused(page))}, not ${check.focus}`));
        }
      }
      if (spec.readers.open) {
        await start('first');
        expect((await tree()) === spec.readers.open, at(`its open tree is\n${await tree()}\nand not\n${spec.readers.open}`));
        await page.keyboard.press('Escape');
      }
      if (spec.focus) {
        await start('leading');
        // A key, so the browser shows the ring.
        await page.keyboard.press('Shift');
        const ring = await page.evaluate(() => {
          let node = document.activeElement!;
          while (node.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;
          const style = getComputedStyle(node);
          return { width: style.outlineWidth, offset: style.outlineOffset };
        });
        expect(JSON.stringify(ring) === JSON.stringify(spec.focus.ring), at(`the ring is ${JSON.stringify(ring)}`));
        const numbers = page.locator('[data-marks="focus"] .marks__number');
        await page.locator('[data-marks="focus"]').scrollIntoViewIfNeeded();
        await numbers.first().waitFor();
        expect((await numbers.allTextContents()).join() === spec.focus.figures.map(() => '1,2').join(), at(`the focus figure's numbers: ${await numbers.allTextContents()}`));
      }
      if (spec.targets) {
        const figure = page.locator('[data-marks="targets"]');
        await figure.scrollIntoViewIfNeeded();
        const sizes = figure.locator('.marks__size');
        await sizes.first().waitFor();
        for (const size of await sizes.allTextContents()) {
          const [width, height] = size.split(' × ').map(Number);
          expect(Math.min(width!, height!) >= spec.targets.least, at(`a target is ${size}`));
        }
        expect((await sizes.count()) === spec.targets.figures.length * 2, at(`${await sizes.count()} targets are drawn`));
      }
      if (spec.display.contrast) {
        for (const mode of ['light', 'dark']) {
          for (const variant of spec.display.contrast.variants) {
            const ratio = await page.evaluate(async ({ figure, slug, mode, variant }) => {
              document.documentElement.dataset.theme = 'baseline';
              document.documentElement.dataset.themeMode = mode;
              const host = document.querySelector<HTMLElement>(`${figure} m-${slug}`)!;
              host.setAttribute('variant', variant);
              await new Promise(done => setTimeout(done, 400));
              // Any color the browser computes (color(srgb …), oklab(…)) as what it paints.
              const numbers = (text: string) => {
                const paint = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')!;
                paint.fillStyle = text;
                paint.fillRect(0, 0, 1, 1);
                return [...paint.getImageData(0, 0, 1, 1).data];
              };
              const light = (color: number[]) => {
                const [r, g, b] = color.slice(0, 3).map(value => { const part = value / 255; return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4; });
                return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
              };
              const style = getComputedStyle(host.shadowRoot!.querySelector('button')!);
              const probe = document.createElement('i');
              probe.style.color = 'var(--mtrl-sys-color-surface-container-low)';
              host.parentElement!.append(probe);
              const behind = numbers(getComputedStyle(probe).color);
              probe.remove();
              const own = numbers(style.backgroundColor);
              const [a, b] = [light(numbers(style.color)), light(own[3] === 0 ? behind : own)].sort((x, y) => y - x);
              return (a! + 0.05) / (b! + 0.05);
            }, { figure: FIGURE, slug, mode, variant });
            expect(ratio >= spec.display.contrast.least, at(`${variant}, ${mode}: the text has ${ratio.toFixed(2)}:1`));
          }
        }
      }
      await context.close();
    }
    await browser.close();
  }
} finally {
  server.stop(true);
}
console.log(`accessibility: ${slugs.length} page${slugs.length === 1 ? '' : 's'}, ${engines.map(engine => engine.name()).join(', ')}, ${checked} checks, ${failures.length} failures`);
for (const failure of failures) console.error(failure);
process.exit(failures.length ? 1 : 0);
