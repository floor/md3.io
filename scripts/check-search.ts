// The site search dialog in a browser: the shortcut and the header button open
// it, results are grouped and marked, the keyboard moves and opens, Escape and
// a click outside close it and give focus back, and it fits a phone.
// BASE_URL checks a running server; without it the check serves the site itself.
import { chromium, type Page } from 'playwright';

const server = process.env.BASE_URL ? null : Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: (await import('../server')).handleRequest });
const base = (process.env.BASE_URL ?? server!.url.href).replace(/\/$/, '');
const browser = await chromium.launch();
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const dialog = page.locator('#search-dialog');
  const input = dialog.getByRole('combobox');
  const options = dialog.getByRole('option');
  const isOpen = () => dialog.evaluate((element: HTMLDialogElement) => element.open);
  const focused = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);

  const typeQuery = async (query: string, first: string) => {
    await input.fill(query);
    await options.first().filter({ hasText: first }).waitFor();
  };
  const results = async (query: string) => (await (await page.request.get(`${base}/api/search?q=${encodeURIComponent(query)}`)).json()).results as { title: string; url: string; section: string; snippet: string }[];

  for (const path of ['/components/dialog/', '/components/dialog/develop/']) {
    console.log(`Checking ${path}`);
    await page.goto(`${base}${path}`);
    await page.waitForLoadState('networkidle');
    for (const modifier of ['Meta', 'Control']) {
      await page.locator('#theme-toggle').focus();
      await page.keyboard.press(`${modifier}+k`);
      assert(await isOpen(), `${modifier}+K opens the dialog on ${path}`);
      await input.waitFor();
      await page.waitForFunction(() => document.getElementById('search-place')?.shadowRoot?.activeElement?.getAttribute('role') === 'combobox');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !(document.getElementById('search-dialog') as HTMLDialogElement).open);
      assert(!await isOpen(), 'Escape closes the dialog');
      assert(await focused() === 'theme-toggle', `focus returns after Escape, got ${await focused()}`);
    }
  }

  // Names and roles.
  await page.locator('#search-trigger').click();
  assert(await isOpen(), 'the header button opens the dialog');
  assert(await page.getByRole('dialog', { name: 'Search the site' }).isVisible(), 'the dialog is named');
  assert(await page.getByRole('combobox', { name: 'Search components and docs' }).isVisible(), 'the input is a labelled combobox');

  // Empty, it offers the site's sections.
  assert((await options.allInnerTexts()).map(text => text.trim()).includes('Components'), 'an empty search offers the sections');

  // Results: Bottom sheets first, its match in the second line, the sections in order with a divider between them.
  await typeQuery('peek', 'Bottom sheets');
  const peek = await results('peek');
  assert(peek[0]!.section === 'Components', `Components comes first, got ${peek[0]!.section}`);
  assert((await options.count()) === peek.length, 'every result is an option');
  assert((await options.first().innerText()).includes(peek[0]!.snippet) && peek[0]!.snippet.includes('peek'), 'the match is in the second line');
  const sections = peek.filter((result, i) => result.section !== peek[i - 1]?.section).length;
  assert((await dialog.locator('[role=separator]').count()) === sections - 1, 'a divider between sections');
  assert(await dialog.getByRole('listbox').isVisible(), 'results are a listbox');

  // No match: said aloud.
  await input.fill('qqzzxx');
  await dialog.locator('#search-status').filter({ hasText: 'No results for “qqzzxx”' }).waitFor({ state: 'attached' });
  assert(await options.count() === 0, 'no match, no options');

  // The list scrolls, under the wheel and with the arrows, at a desk's and a phone's size.
  for (const [width, height] of [[1440, 900], [390, 500]] as const) {
    await page.setViewportSize({ width, height });
    await typeQuery('button', 'Buttons');
    const list = dialog.locator('.mtrl-search__suggestions');
    await list.hover();
    await page.mouse.wheel(0, 300);
    await page.waitForFunction(() => document.getElementById('search-place')!.shadowRoot!.querySelector('.mtrl-search__suggestions')!.scrollTop > 0);
    await page.keyboard.press('ArrowUp');
    await page.waitForFunction(() => {
      const root = document.getElementById('search-place')!.shadowRoot!;
      const panel = root.querySelector('.mtrl-search__suggestions')!.getBoundingClientRect();
      const last = [...root.querySelectorAll('[role=option]')].at(-1)!;
      const box = last.getBoundingClientRect();
      return last.getAttribute('aria-selected') === 'true' && box.top >= panel.top - 1 && box.bottom <= panel.bottom + 1 && panel.bottom <= innerHeight + 1;
    });
    await input.fill('');
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await typeQuery('peek', 'Bottom sheets');

  // Escape empties the query first.
  await page.keyboard.press('Escape');
  assert(await isOpen() && await input.inputValue() === '', 'the first Escape empties the query');

  // Arrows move, Enter opens.
  await typeQuery('dialog', 'Dialogs');
  assert((await options.first().locator('strong').textContent()) === 'Dialog', 'the match is marked');
  const dialogs = await results('dialog');
  const count = await options.count();
  assert(count > 2 && count === dialogs.length, 'dialog has several results');
  await page.keyboard.press('ArrowDown');
  assert(await options.nth(0).getAttribute('aria-selected') === 'true', 'ArrowDown moves to the first result');
  assert(await input.getAttribute('aria-activedescendant') === await options.nth(0).getAttribute('id'), 'the input points at the active result');
  await page.keyboard.press('ArrowDown');
  assert(await options.nth(1).getAttribute('aria-selected') === 'true', 'ArrowDown moves to the second result');
  // Above the first is the field itself, then the last.
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowUp');
  assert(await options.nth(count - 1).getAttribute('aria-selected') === 'true', 'ArrowUp wraps to the last result');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const target = dialogs[0]!.url;
  await Promise.all([page.waitForURL(`${base}${target}`), page.keyboard.press('Enter')]);
  console.log(`Enter opened ${target}`);

  // A click outside the panel closes it.
  await page.waitForLoadState('networkidle');
  await page.locator('#search-trigger').click();
  await input.waitFor();
  await page.mouse.click(20, 880);
  assert(!await isOpen(), 'a click outside closes the dialog');
  assert(await focused() === 'search-trigger', 'focus returns to the header button');

  // A phone: the button is in the header, the panel fits.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/components/bottom-sheet/develop/`);
  const button = await page.locator('#search-trigger').boundingBox();
  assert(button && button.x + button.width <= 390, 'the search button fits the header at 390px');
  await page.locator('#search-trigger').click();
  await typeQuery('no-close-on-escape', '');
  const panel = await dialog.locator('.mtrl-search__surface').boundingBox();
  assert(panel && panel.x >= 0 && panel.width <= 390, `the panel fits at 390px, got ${JSON.stringify(panel)}`);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'no horizontal scroll at 390px');
  await page.keyboard.press('Escape');

  // /?q= opens the search on its term (the home page's SearchAction), and leaves the address.
  await page.goto(`${base}/?q=dialog`);
  await options.first().filter({ hasText: 'Dialogs' }).waitFor();
  assert(await isOpen() && await input.inputValue() === 'dialog', '/?q=dialog opens the search on "dialog"');
  assert(new URL(page.url()).search === '', `the query leaves the address, got ${page.url()}`);
  await page.keyboard.press('Escape');

  assert(!errors.length, `no console errors: ${errors.join('\n')}`);
  console.log('Search dialog checks passed.');
}
finally {
  await browser.close();
  server?.stop(true);
}
