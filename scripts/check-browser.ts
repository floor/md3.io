import { resolveTheme, THEME_COLORS, THEME_STYLES } from '../src/shared/theme-choice';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { handleRequest } from '../server';
import * as panel from './panel-driver';
import { checkPlaygroundLayout } from './check-playground-layout';
import { checkInputTargets } from './check-input-targets';
import { checkPageLayout } from './check-page-layout';
import { playgroundPublic } from '../src/shared/visibility';

const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const base = server.url.toString();
const output = resolve(import.meta.dir, '../analysis/browser/check-browser');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const errors: string[] = [];
function assert(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.goto(base);
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.screenshot({ animations: 'disabled', path: `${output}/home-desktop.png`, fullPage: true });
  await page.getByRole('link', { name: 'Explore components' }).click();
  await page.waitForURL(url => url.pathname === '/components/');

  const cornerContext = await browser.newContext({
    viewport: { width: 1440, height: 900 }, colorScheme: 'dark', deviceScaleFactor: 2, reducedMotion: 'reduce',
  });
  try {
    const carousel = await cornerContext.newPage();
    // The corner is measured against one even fill: the Layers header set's rings (header-sets.ts), whatever the
    // site's default set draws.
    await carousel.goto(new URL('/components/carousel/?headers=layers', base).href);
    await carousel.evaluate(() => document.fonts.ready.then(() => undefined));
    const hero = carousel.locator('.component-hero__visual');
    await hero.locator('.mtrl-pattern__waves').waitFor();
    const box = await hero.boundingBox();
    assert(box, 'The Carousel hero has no visible art tile');
    const radius = await hero.evaluate(node => parseFloat(getComputedStyle(node).borderBottomLeftRadius));
    assert(radius > 0, 'The Carousel hero has no rounded bottom-left corner');
    const clip = {
      x: Math.floor(box.x) - 6, y: Math.floor(box.y + box.height - radius) - 6,
      width: Math.ceil(radius) + 12, height: Math.ceil(radius) + 12,
    };
    const screenshot = await carousel.screenshot({ clip, scale: 'device', animations: 'disabled' });
    const { data, info } = await sharp(screenshot).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const centerX = (box.x + radius - clip.x) * 2;
    const centerY = (box.y + box.height - radius - clip.y) * 2;
    const weights = [0.2126, 0.7152, 0.0722];
    const luminance = (x: number, y: number) => weights.reduce((sum, weight, channel) => {
      const value = data[(y * info.width + x) * info.channels + channel]! / 255;
      const linear = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      return sum + weight * linear;
    }, 0);
    let edgePixels = 0, brightPixels = 0;
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        const dx = x + 0.5 - centerX, dy = y + 0.5 - centerY;
        const distance = Math.hypot(dx, dy);
        if (dx >= 0 || dy <= 0 || Math.abs(distance - radius * 2) > 0.75) continue;
        // Sample just inside the wave and just outside it on the page, along the same radius.
        const adjacent = (offset: number) => {
          const scale = (radius * 2 + offset) / distance;
          return luminance(Math.floor(centerX + dx * scale), Math.floor(centerY + dy * scale));
        };
        edgePixels++;
        // Allow subpixel colour rounding while rejecting a visible fringe.
        if (luminance(x, y) - Math.max(adjacent(-4), adjacent(4)) >= 0.005) brightPixels++;
      }
    }
    assert(edgePixels > 0 && brightPixels === 0, `Carousel hero: ${brightPixels}/${edgePixels} edge pixels are visibly brighter than both adjacent fills`);
  } finally {
    await cornerContext.close();
  }

  await page.goto(new URL('/components/button/playground/', base).href);
  const preview = page.frameLocator('#preview');
  const button = preview.getByRole('button', { name: 'Button', exact: true });
  await button.waitFor();
  await button.click();
  await page.getByRole('status').filter({ hasText: 'Buttons clicked' }).waitFor();
  await page.screenshot({ animations: 'disabled', path: `${output}/button-desktop.png`, fullPage: true });

  const originalButton = await button.elementHandle();
  const previewHeight = (await page.locator('.preview-panel').boundingBox())!.height;
  const codeToggle = page.locator('.preview-heading').getByRole('button', { name: 'Code', exact: true });
  const codePanel = page.getByRole('region', { name: 'Code', exact: true });
  const copyCode = page.locator('#code-panel #copy-code');
  // Copy belongs to code view now; the removed tabs/heading action are not controls to test.
  assert(!await copyCode.isVisible(), 'Live preview exposed the code-only Copy action');
  const switchView = async (code: boolean, keyboard = false) => {
    if (keyboard) { await codeToggle.focus(); await codeToggle.press('Enter'); }
    else await codeToggle.click();
    await page.locator(code ? '#code-panel' : '#live-panel').waitFor();
    assert(await codeToggle.getAttribute('aria-pressed') === String(code), 'Code toggle did not announce its selected view');
  };
  await switchView(true);
  assert(await codePanel.isVisible(), 'Code did not open in the playground');
  assert(await page.locator('#generated-code .hljs-keyword').count() > 0 && await page.locator('#generated-code .hljs-string').count() > 0, 'JavaScript syntax highlighting is missing');
  const darkKeywordColor = await page.locator('#generated-code .hljs-keyword').first().evaluate(element => getComputedStyle(element).color);
  assert(await copyCode.isVisible(), 'Code view did not show its Copy action');
  assert(!await page.locator('#preview').isVisible(), 'Preview remains visible in code view');
  assert(Math.abs((await page.locator('.preview-panel').boundingBox())!.height - previewHeight) < 1, 'Switching views changes playground height');
  await switchView(false, true);
  assert(!await copyCode.isVisible(), 'Closing code left its Copy action visible');
  assert(await originalButton!.evaluate(node => node === node.ownerDocument.querySelector('button')), 'Switching views recreated the component');
  await switchView(true, true);
  await panel.openSettings(page);
  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('Code view update');
  assert((await page.locator('#generated-code').textContent())?.includes('Code view update'), 'Code view does not update with the configuration');
  await page.screenshot({ animations: 'disabled', path: `${output}/button-code-desktop.png`, fullPage: true });
  await switchView(false);
  await preview.getByRole('button', { name: 'Code view update', exact: true }).waitFor();
  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('<img src=x onerror=alert(1)>');
  assert((await page.locator('#generated-code').textContent())?.includes('<img src=x onerror=alert(1)>'), 'Highlighting changed literal code content');
  assert(await page.locator('#generated-code img').count() === 0, 'Highlighting interpreted component text as HTML');
  assert((await page.locator('#generated-code .hljs-string').allTextContents()).some(text => text.includes('<img')), 'Edited values lost syntax highlighting');
  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('Button');

  for (const variant of ['filled', 'tonal', 'outlined', 'elevated', 'text']) {
    await page.locator('#control-variant').click();
    // The option labels are the values themselves, lowercase, as the native
    // panel's select wrote them.
    await page.getByRole('option', { name: variant, exact: true }).click();
    await page.waitForFunction(value => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('button')?.classList.contains(`mtrl-button--${value}`), variant);
  }
  for (const size of ['xs', 's', 'm', 'l', 'xl']) {
    await page.locator('m-button-group[data-group-for="size"]').getByRole('button', { name: size.toUpperCase(), exact: true }).click();
    await page.waitForFunction(value => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('button')?.classList.contains(`mtrl-button--${value}`), size);
  }
  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('Save changes');
  await page.locator('m-button-group[data-group-for="icon"]').getByRole('button', { name: 'heart' }).click();
  // The switch's label is slotted inside it, and its input covers the whole
  // host: click the switch itself, by its accessible name.
  await page.getByRole('switch', { name: 'Square shape', exact: true }).click();
  await page.getByRole('switch', { name: 'Disabled', exact: true }).click();
  await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector<HTMLButtonElement>('button')?.disabled);
  // One appearance for the whole site: the theme and mode live in the shell (the rail from
  // 600px, the phone's bar below), not the playground heading, and reach the preview and
  // the panel together.
  assert(await page.locator('.preview-heading #preview-theme').count() === 0, 'The playground heading still has its own theme select');
  assert(await page.locator('#site-primary-rail .header__themes #theme-picker, .header .header__themes #theme-picker').first().isVisible(), 'The shell has no Themes button');
  await panel.chooseTheme(page, 'Blue');
  await panel.chooseMode(page, 'dark');
  await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.documentElement.dataset.theme === 'blue-baseline');
  assert(await page.locator('html').getAttribute('data-theme-mode') === 'dark', 'The site is not in the dark mode it chose');
  await panel.switchMode(page, page.locator('#theme-toggle'));
  const lightKeywordColor = await page.locator('#generated-code .hljs-keyword').first().evaluate(element => getComputedStyle(element).color);
  assert(lightKeywordColor !== darkKeywordColor, 'Syntax colors did not follow the site theme');
  await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.documentElement.dataset.themeMode === 'light');
  assert(await preview.locator('html').getAttribute('data-theme-mode') === 'light', "The site's mode did not reach the preview");
  await panel.switchMode(page, page.locator('#theme-toggle'));
  await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.documentElement.dataset.themeMode === 'dark');
  await switchView(true);
  await page.getByRole('button', { name: 'Copy code', exact: true }).click();
  await page.getByRole('status').filter({ hasText: 'Code copied' }).waitFor();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert(copied === await page.locator('#generated-code').textContent(), 'Copied code differs from the highlighted source');
  assert(copied.includes('Save changes') && copied.includes('disabled: true') && copied.includes("createSchemeByName('#0061a4'"), 'Copied code is stale');
  // Material's component CSS stays in the frame and the elements' shadow roots. The
  // page may load the chosen theme's sheet (one appearance for the whole site): its
  // roles land on <html data-theme> itself (layout step 8: the site's own colours
  // follow the theme) and on the material scopes, and nowhere else.
  const leak = await page.evaluate(() => ({
    sheets: [...document.styleSheets].map(sheet => sheet.href ?? '').filter(href => href.includes('/dist/material/') && !href.includes('/dist/material/themes/')),
    themed: [...document.querySelectorAll('[data-theme]')].filter(element => element !== document.documentElement && !element.matches('.playground--material, .site-material')).map(element => element.tagName),
  }));
  assert(leak.sheets.length === 0 && leak.themed.length === 0, `Material CSS leaked into the site: ${JSON.stringify(leak)}`);
  // Layout step 8: the site's own surfaces take the chosen theme's roles at the root.
  await page.waitForFunction(() => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--mtrl-sys-color-surface)';
    document.body.append(probe);
    const surface = getComputedStyle(probe).color;
    probe.remove();
    // The page's background is on <html> (styles/shell.css); the body is transparent over it.
    return document.documentElement.dataset.theme === 'blue-baseline' && getComputedStyle(document.documentElement).backgroundColor === surface;
  });
  await page.screenshot({ animations: 'disabled', path: `${output}/button-configured.png`, fullPage: true });
  await switchView(false);
  // The pilot has no Reset: the Scenario select's Default is the way back.
  assert(await page.getByRole('button', { name: 'Reset', exact: true }).count() === 0, 'The material panel still shows Reset');
  await page.locator('#scenario').click();
  await page.getByRole('option', { name: 'Default', exact: true }).click();
  await page.waitForFunction(() => String((document.querySelector('#button-text') as HTMLElement & { value?: string } | null)?.value) === 'Button');
  await button.waitFor();
  await page.waitForFunction(() => !document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector<HTMLButtonElement>('button')?.disabled);
  assert(await button.isEnabled(), 'Default did not enable the button');
  const assertAppearance = async (theme: string, mode: string) => {
    await page.waitForFunction(({ theme, mode }) => {
      const root = document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.documentElement;
      return root?.dataset.theme === theme && root?.dataset.themeMode === mode;
    }, { theme, mode });
    // The site's appearance (header), and the form's copy of it in the heading.
    const now = await page.evaluate(() => ({
      site: `${document.documentElement.dataset.siteTheme}/${document.documentElement.dataset.themeMode}`,
      form: `${document.querySelector<HTMLInputElement>('input[data-appearance="theme"]')?.value}/${document.querySelector<HTMLInputElement>('input[data-appearance="mode"]')?.value}`,
    }));
    assert(now.site === `${theme}/${mode}` && now.form === `${theme}/${mode}`, `Appearance lost the saved preference: ${JSON.stringify(now)}`);
    const code = await page.locator('#generated-code').textContent();
    const choice = resolveTheme(theme);
    if (choice.color === 'purple') assert(code?.includes(`dataset.theme = '${theme}'`) && code.includes(`dataset.themeMode = '${mode}'`), 'Generated code lost the saved appearance');
    else {
      const seed = THEME_COLORS.find(c => c.id === choice.color)!.seed;
      const variant = THEME_STYLES.find(s => s.id === choice.style)!.variant;
      assert(code?.includes(`applyScheme(createSchemeByName('${seed}', { variant: '${variant}', mode: '${mode}', contrast: 0 }))`), 'Generated code lost the saved appearance');
    }
  };
  await assertAppearance('blue-baseline', 'dark');
  // Filled controls and accent-tinted surfaces keep AA contrast in a dark theme
  // and a light one: text on a role fill is that role's on-pair (white on a dark
  // theme's light primary was 1.7:1). Covers the Styles toggles (checked and
  // not), the primary buttons, and every surface the primary-container fill
  // paints, including blockquotes and the Colour Lab's checked segments.
  // Also cover the Workbench's controls and the search dialog's active result.
  for (const [theme, mode] of [['blue-baseline', 'dark'], ['baseline', 'dark'], ['green-baseline', 'dark'], ['green-baseline', 'light']] as const) {
    const themedContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await themedContext.addInitScript(([t, m]) => {
      localStorage.setItem('md3-preview-appearance', JSON.stringify({ theme: t, mode: m }));
      localStorage.setItem('md3-site-mode', m!);
    }, [theme, mode]);
    const themedPage = await themedContext.newPage();
    // The Workbench renders the filled samples; the Styles index only links to them.
    for (const route of ['styles/workbench/', 'styles/color-lab/', 'components/menu/develop/', '']) {
      await themedPage.goto(`${base}${route}`);
      await themedPage.waitForTimeout(400);
      if (route.endsWith('/develop/')) {
        // Wait for the search result and its real selected state before measuring it.
        await themedPage.locator('#search-trigger').click();
        const dialog = themedPage.locator('#search-dialog');
        const resultsUrl = new URL('/api/search?q=button', base).href;
        const results = themedPage.waitForResponse(response => response.url() === resultsUrl && response.ok());
        await dialog.getByRole('combobox').fill('button');
        await results;
        await dialog.getByRole('option', { name: /Buttons/ }).first().waitFor();
        await themedPage.keyboard.press('ArrowDown');
        await dialog.getByRole('option', { selected: true }).waitFor();
      }
      const rows = await themedPage.evaluate(() => {
        // The selected search result uses color-mix(), whose computed channels need sRGB conversion.
        const sample = document.createElement('canvas');
        sample.width = sample.height = 1;
        const pixel = sample.getContext('2d', { willReadFrequently: true })!;
        const color = (css: string) => {
          pixel.clearRect(0, 0, 1, 1);
          pixel.fillStyle = css;
          pixel.fillRect(0, 0, 1, 1);
          return pixel.getImageData(0, 0, 1, 1).data;
        };
        const luminance = (rgb: string) => {
          const [r, g, b] = Array.from(color(rgb).slice(0, 3), part => {
            const value = part / 255;
            return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        };
        const paintedParent = (node: Element): Element | null => {
          const root = node.getRootNode();
          return node.assignedSlot ?? node.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
        };
        const decorative = (element: Element): boolean => {
          for (let node: Element | null = element; node; node = paintedParent(node)) {
            if (node.getAttribute('aria-hidden') === 'true') return true;
          }
          return false;
        };
        const backgroundOf = (element: Element): string => {
          // Alpha backgrounds (the accent-glow wash) composite over what is under them.
          const composite = (node: Element | null): [number, number, number] => {
            if (!node) return [255, 255, 255];
            const parts = color(getComputedStyle(node).backgroundColor);
            const alpha = parts[3]! / 255;
            if (alpha >= 1) return [parts[0]!, parts[1]!, parts[2]!];
            if (alpha <= 0) return composite(paintedParent(node));
            const under = composite(paintedParent(node));
            return [0, 1, 2].map(i => Math.round(parts[i]! * alpha + under[i]! * (1 - alpha))) as [number, number, number];
          };
          return `rgb(${composite(element).join(', ')})`;
        };
        const roleColor = (role: string) => {
          const probe = document.createElement('span');
          probe.style.color = `var(${role})`;
          document.body.append(probe);
          const color = getComputedStyle(probe).color;
          probe.remove();
          return color;
        };
        const container = roleColor('--mtrl-sys-color-primary-container');
        // The filled controls named above, every surface painted with the
        // primary-container fill, and the text inside those surfaces.
        const tinted = [...document.querySelectorAll<HTMLElement>('*')].filter(element => getComputedStyle(element).backgroundColor === container);
        const inside = tinted.flatMap(element => [element, ...element.querySelectorAll<HTMLElement>('*')]);
        const selected = document.querySelector('#search-dialog[open] #search-place')?.shadowRoot?.querySelector('[role="option"][aria-selected="true"]');
        const selectedText = selected ? [selected, ...selected.querySelectorAll('*')] : [];
        const controls = document.querySelectorAll('.choice input + span, .hero__actions .mtrl-button__text, .styles-page .ui-btn');
        const candidates = [...new Set([...controls, ...inside, ...selectedText])];
        return candidates.filter(element => !decorative(element) && element.getBoundingClientRect().width > 0
          && ([...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) || element instanceof SVGElement)).map(element => {
          const style = getComputedStyle(element);
          const ratio = (Math.max(luminance(style.color), luminance(backgroundOf(element))) + 0.05) / (Math.min(luminance(style.color), luminance(backgroundOf(element))) + 0.05);
          const large = parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.66 && Number(style.fontWeight) >= 700);
          return { text: element.textContent?.trim().slice(0, 24), ratio, large, iconOnly: !element.textContent?.trim(), who: `${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''}` };
        });
      });
      assert(rows.length >= 1, `${theme}/${mode} ${route || 'home'}: no filled controls found for the contrast check`);
      for (const row of rows) {
        const needed = row.large || row.iconOnly ? 3 : 4.5;
        assert(row.ratio >= needed, `${theme}/${mode} ${route || 'home'}: "${row.text}" (${row.who}) is ${row.ratio.toFixed(2)}:1 (want ${needed}:1)`);
      }
    }
    await themedContext.close();
  }
  // Hold both the iframe document and application bundles to expose loading-time flashes.
  const loadingPage = await context.newPage();
  let releaseDocument!: () => void;
  let releaseModules!: () => void;
  const documentGate = new Promise<void>(resolve => { releaseDocument = resolve; });
  const modulesGate = new Promise<void>(resolve => { releaseModules = resolve; });
  await loadingPage.route('**/preview/**', async route => { await documentGate; await route.continue(); });
  await loadingPage.route('**/dist/*.js', async route => { await modulesGate; await route.continue(); });
  try {
    await loadingPage.goto(`${base}components/icon-button/playground/`, { waitUntil: 'commit' });
    await loadingPage.locator('#preview').waitFor();
    await loadingPage.waitForFunction(() => getComputedStyle(document.querySelector('#preview')!).colorScheme === 'dark');
    const background = await loadingPage.locator('#preview').evaluate(element => getComputedStyle(element).backgroundColor);
    // The loading backdrop is the chosen theme's surface (ocean, dark, here), not a fixed colour.
    const role = (name: string) => loadingPage.evaluate(name => {
      const probe = document.createElement('span');
      probe.style.color = `var(--mtrl-sys-color-${name})`;
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    }, name);
    const surface = await role('surface');
    // The preview's own page is the theme's surface-container-low.
    const preview = await role('surface-container-low');
    assert(background === surface, `The empty iframe has a light loading background (${background} vs the theme surface ${surface})`);
    releaseDocument();
    const loadingFrame = loadingPage.frameLocator('#preview');
    await loadingFrame.locator('#stage').waitFor({ state: 'attached' });
    assert(await loadingFrame.locator('html').getAttribute('data-theme-mode') === 'dark', 'Preview waits for a bundle to apply dark mode');
    assert(await loadingFrame.locator('html').getAttribute('data-theme') === 'blue-baseline', 'Preview waits for a bundle to apply the saved color theme');
    await loadingPage.waitForFunction(surface => {
      const doc = document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument;
      return doc?.body && getComputedStyle(doc.body).backgroundColor === surface;
    }, preview);
    await loadingFrame.locator('html').evaluate(root => {
      const modes: string[] = [];
      (window as any).__previewModes = modes;
      new MutationObserver(records => {
        for (const record of records) if (record.attributeName === 'data-theme-mode') modes.push(record.oldValue || '', root.getAttribute('data-theme-mode') || '');
      }).observe(root, { attributes: true, attributeOldValue: true });
    });
    releaseModules();
    await loadingPage.waitForLoadState('load');
    await loadingFrame.getByRole('button', { name: 'Add to favorites' }).waitFor();
    assert(await loadingFrame.locator('html').evaluate(() => !(window as any).__previewModes.includes('light')), 'Module startup reverted to light mode');
  } finally {
    releaseDocument();
    releaseModules();
    await loadingPage.close();
  }
  const componentList = page.getByRole('navigation', { name: 'Component list', exact: true });
  // At 1440px the component list is the rail's drawer: it opens on resting on Components.
  const openComponentList = () => page.locator('m-navigation-rail a[href="/components/"]').hover();
  // The list opens a component's Overview; its Playground tab holds the playground.
  const openPlayground = async (slug: string) => {
    await page.waitForURL(url => url.pathname === `/components/${slug}/`, { waitUntil: "commit" });
    // The Overview's own content, swapped in by client navigation, before its tab is clicked.
    await page.locator('.scenarios, .property-sections').first().waitFor();
    // While the playground is hidden (playgroundPublic) it has no tab: open it by its address.
    if (playgroundPublic) await page.locator(`.navigation-tabs a[href="/components/${slug}/playground/"]`).click();
    else await page.goto(new URL(`/components/${slug}/playground/`, page.url()).href);
    await page.waitForURL(url => url.pathname === `/components/${slug}/playground/`, { waitUntil: "commit" });
    await page.locator("#preview").waitFor();
  };
  await openComponentList();
  await componentList.getByRole('link', { name: 'Icon buttons', exact: true }).click();
  await openPlayground('icon-button');
  await assertAppearance('blue-baseline', 'dark');
  await page.reload();
  await assertAppearance('blue-baseline', 'dark');
  // A subsequent choice must replace the previous preference on the next component.
  await panel.chooseTheme(page, 'Green');
  await panel.chooseMode(page, 'light');
  await openComponentList();
  await componentList.getByRole('link', { name: 'Button groups', exact: true }).click();
  await openPlayground('button-group');
  await assertAppearance('green-baseline', 'light');
  assert(await page.locator('html').getAttribute('data-theme-mode') === 'light', 'The site mode and the preview mode moved apart');
  await page.evaluate(() => localStorage.setItem('md3-preview-appearance', '{invalid json'));
  await page.reload();
  // An unreadable saved appearance is no choice: Purple, Baseline (the owner, 2026-12-02).
  await assertAppearance('baseline', 'light');

  await page.goto(`${base}components/button/develop/`);
  await page.locator('.component-hero h1').waitFor();
  await page.screenshot({ animations: 'disabled', path: `${output}/docs-desktop.png`, fullPage: false });
  // The first entry is the page itself, at its own address; the next ones are its sections.
  assert(await page.locator('.doc-toc a').first().getAttribute('href') === '/components/button/develop/', 'The contents do not start with the page');
  const tocHref = await page.locator('.doc-toc a').nth(1).getAttribute('href');
  assert(tocHref && await page.locator(tocHref).count() === 1, 'TOC target is missing');

  // Each served CSS bundle can override the shared shell. Check computed styles
  // across the boundaries on one route from every bundle.
  const routes = [
    { name: 'home', path: '' },
    { name: 'playground', path: 'components/button/playground/' },
    { name: 'catalog', path: 'components/' },
    { name: 'docs', path: 'core/frameworks/' },
    { name: 'styles', path: 'styles/' },
    { name: 'colour-lab', path: 'styles/color-lab/' },
    { name: 'themes', path: 'styles/themes/' },
  ];
  const bar = page.locator('#site-primary-bar');
  const rail = page.locator('#site-primary-rail');
  const primary = page.getByRole('navigation', { name: 'Primary navigation', exact: true });
  const capture = resolve(output, 'breakpoints');
  await mkdir(capture, { recursive: true });
  for (const { name, path } of routes) {
    await page.goto(`${base}${path}`);
    for (const width of [360, 390, 412, 599, 600, 700, 839, 840, 1024, 1199, 1200, 1440, 1599, 1600]) {
      await page.setViewportSize({ width, height: 900 });
      const compact = width < 600;
      const tier = `${name} at ${width}px`;
      const inactive = compact ? rail : bar;
      await page.waitForFunction(compact => {
        const bar = document.querySelector<HTMLElement>('#site-primary-bar')!;
        const rail = document.querySelector<HTMLElement>('#site-primary-rail')!;
        return bar.hidden === !compact && rail.hidden === compact;
      }, compact);
      const geometry = await page.evaluate(() => {
        const header = document.querySelector<HTMLElement>('.header')!;
        const layout = document.querySelector<HTMLElement>('.layout')!;
        const root = document.documentElement;
        return {
          headerWidth: header.clientWidth,
          headerScroll: header.scrollWidth,
          layoutWidth: layout.getBoundingClientRect().width,
          viewportWidth: root.clientWidth,
          documentScroll: root.scrollWidth,
          logoSize: getComputedStyle(document.querySelector('.header__logo')!).fontSize,
          padding: getComputedStyle(root).getPropertyValue('--page-padding').trim(),
        };
      });
      assert(geometry.headerScroll <= geometry.headerWidth && geometry.documentScroll <= width,
        `${tier}: horizontal overflow ${JSON.stringify(geometry)}`);
      assert(geometry.logoSize === (width < 600 ? '20px' : '23px'), `${tier}: wrong shell sizing`);
      // One padding from 600px: the page no longer jumps at 1200px (styles/tokens.css).
      const padding = width < 600 ? '28px 18px 40px' : '32px 40px 64px';
      assert(geometry.padding === padding, `${tier}: wrong page spacing`);
      // The shell spans the window: the rail and drawer stay at its left edge, and the
      // page's content keeps its own readable width (styles/shell.css).
      assert(Math.abs(geometry.layoutWidth - geometry.viewportWidth) < 1, `${tier}: the shell does not span the window`);
      assert(await bar.isVisible() === compact && await rail.isVisible() === !compact
        && await primary.count() === 1, `${tier}: wrong primary navigation`);
      if (!compact) {
        assert(Math.abs((await rail.boundingBox())!.width - 88) < 1, `${tier}: wrong rail width`);
      }
      if ([390, 599, 600, 700].includes(width)) {
        const focused = await inactive.locator('a').first().evaluate(node => {
          node.focus();
          return document.activeElement === node;
        });
        assert(!focused, `${tier}: hidden navigation accepted keyboard focus`);
      }
      if ((name === 'home' || name === 'docs') && [390, 599, 600].includes(width)) {
        await page.locator('#search-trigger').click();
        const search = page.getByRole('dialog', { name: 'Search the site' });
        const searchPanel = search.locator('.mtrl-search__surface');
        const bounds = await searchPanel.boundingBox();
        assert(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width,
          `${tier}: search exceeds the viewport`);
        const panelWidth = await searchPanel.evaluate(node => parseFloat(getComputedStyle(node).width));
        assert(width < 600 ? panelWidth === width : panelWidth < width, `${tier}: wrong search presentation`);
        await page.keyboard.press('Escape');
        assert(await page.locator('#search-trigger').evaluate(node => document.activeElement === node),
          `${tier}: search lost focus on close`);
      }
      if ((name === 'home' && [390, 600, 839, 840, 1200, 1600].includes(width))
        || (name === 'playground' && [700, 1024, 1440].includes(width))) {
        await page.screenshot({ path: `${capture}/${name}-${width}.png`, animations: 'disabled' });
      }
    }
  }

  await page.goto(`${base}components/button/playground/`);
  await page.setViewportSize({ width: 599, height: 900 });
  await bar.getByRole('link', { name: 'Core', exact: true }).focus();
  await page.setViewportSize({ width: 600, height: 900 });
  // The rail's links live in m-navigation-rail's shadow root: follow focus into it.
  await page.waitForFunction(() => {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return !!active?.closest('a[href="/core/"]') && !!document.getElementById('site-primary-rail')?.contains((active.getRootNode() as ShadowRoot).host ?? active);
  });
  await page.setViewportSize({ width: 599, height: 900 });
  await page.waitForFunction(() => document.activeElement === document.querySelector('#site-primary-bar a[href="/core/"]'));

  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto(`${base}core/frameworks/react/`);
  const tocLink = page.locator('.doc-toc a[href^="#"]:visible').first();
  const headingId = (await tocLink.getAttribute('href'))!.slice(1);
  await tocLink.focus();
  await page.screenshot({ path: `${capture}/toc-focus-1200.png`, animations: 'disabled' });
  await page.setViewportSize({ width: 1199, height: 900 });
  await page.waitForFunction(id => document.activeElement?.id === id, headingId);
  await page.screenshot({ path: `${capture}/toc-focus-1199.png`, animations: 'disabled' });
  await page.setViewportSize({ width: 1200, height: 900 });
  assert(await page.evaluate(id => document.activeElement?.id === id, headingId), 'The heading keeps focus as the TOC returns');

  // The header (logo, navigation, search, Themes and mode buttons; no section crumb any
  // more) and the document do not overflow at 360, 599 or 600 px.
  const breadcrumb = () => page.evaluate(() => {
    const header = document.querySelector('.header') as HTMLElement;
    const root = document.documentElement;
    return {
      headerFits: header.scrollWidth === header.clientWidth,
      documentFits: root.scrollWidth === root.clientWidth,
    };
  });
  const fits = (width: number, reading: { headerFits: boolean; documentFits: boolean }) =>
    assert(reading.headerFits && reading.documentFits, `At ${width} px the header or the document overflows horizontally`);
  await page.setViewportSize({ width: 360, height: 844 });
  fits(360, await breadcrumb());
  await page.setViewportSize({ width: 599, height: 844 });
  fits(599, await breadcrumb());
  await page.setViewportSize({ width: 600, height: 844 });
  fits(600, await breadcrumb());

  // Layout step 6, the reading measure: prose is as wide as the column up to the
  // measure (100ch: widened from 42ch at the owner's request on 2026-11-21, then to 80ch and 100ch on 2026-11-24), up to about 125
  // characters a line. Full lines only — a paragraph's last line is short by nature.
  // Measured with the documentation's own font once fonts are ready.
  const measureProse = () => page.evaluate(() => {
    const md = document.querySelector('.md')!;
    const fullLines = (paragraph: HTMLElement): number[] => {
      const lines = new Map<number, { chars: number; width: number }>();
      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
      const texts: Text[] = [];
      while (walker.nextNode()) texts.push(walker.currentNode as Text);
      for (const node of texts) {
        for (let i = 0; i < node.textContent!.length; i++) {
          const range = document.createRange();
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const rect = range.getBoundingClientRect();
          if (!rect.width) continue;
          const key = Math.round(rect.top / 4);
          const line = lines.get(key) ?? { chars: 0, width: 0 };
          line.chars++;
          line.width += rect.width;
          lines.set(key, line);
        }
      }
      return [...lines.values()].filter(line => line.width > paragraph.clientWidth * 0.95).map(line => line.chars);
    };
    // Visible prose only: other frameworks' variants are hidden (0px wide).
    const prose = [...md.querySelectorAll<HTMLElement>('p')].filter(p => p.textContent!.trim().length > 120 && !p.closest('pre, table, .doc-example') && p.getClientRects().length > 0);
    const lines = prose.slice(0, 12).flatMap(fullLines).sort((a, b) => a - b);
    // Long inline code and URLs wrap inside the paragraph instead of the page.
    const overflowing = prose.filter(p => p.scrollWidth > p.clientWidth + 1).length;
    // Wide code blocks and tables scroll inside the column, not the page.
    const mdBox = md.getBoundingClientRect();
    const escapees = [...md.querySelectorAll('pre, .md-table')].filter(block => {
      const box = block.getBoundingClientRect();
      return box.width > 0 && (box.left < mdBox.left - 0.5 || box.right > mdBox.right + 0.5);
    }).map(block => `${block.tagName}.${String(block.className).slice(0, 40)}${block.textContent.trim().slice(0, 30)}`);
    const codeWidth = Math.max(0, ...[...md.querySelectorAll('pre')].map(block => block.getBoundingClientRect().width));
    const mdStyle = getComputedStyle(md);
    const column = md.clientWidth - parseFloat(mdStyle.paddingLeft) - parseFloat(mdStyle.paddingRight);
    // Each paragraph is as wide as the column, up to the measure.
    const narrow = prose.filter(p => p.getBoundingClientRect().width < Math.min(column, parseFloat(getComputedStyle(p).maxWidth) || column) - 1).length;
    return {
      narrow,
      count: lines.length,
      median: lines[Math.floor(lines.length / 2)] ?? 0,
      longest: lines[lines.length - 1] ?? 0,
      codeWidth,
      overflowing,
      escapees,
      fits: document.documentElement.scrollWidth <= window.innerWidth,
      toc: (document.querySelector('.doc-toc') as HTMLElement | null)?.offsetParent !== null,
    };
  });
  const measureAt = async (width: number, route: string) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${base}${route}`);
    // A guide's title is in its article; a component's Develop tab carries it in its header.
    await page.locator(':is(.md, .component-hero, .page-hero) h1').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    const reading = await measureProse();
    assert(reading.count >= 2 && reading.narrow === 0 && reading.longest <= 125,
      `${route} at ${width}: ${reading.narrow} paragraphs narrower than the column; lines ${reading.median}–${reading.longest} characters over ${reading.count} full lines (want the column up to the measure, at most 125)`);
    assert(reading.overflowing === 0, `${route} at ${width}: ${reading.overflowing} paragraphs overflow their line box`);
    assert(reading.escapees.length === 0 && reading.fits, `${route} at ${width}: a code block or table escapes the column (${reading.escapees.join('; ')})`);
    // The measure caps the prose, never the column: at desktop widths a code block
    // spans the column again, not the reading width (today's 320px capture fails this).
    if (width === 1440) assert(reading.codeWidth >= 600, `${route} at ${width}: code blocks are ${reading.codeWidth}px wide (want the column, 600+)`);
    // Scrollable code blocks are keyboard scrollable in every browser, not only
    // Chromium: each is a named, focusable group (Firefox/Safari focus rule).
    const blocks = await page.locator('.md pre').evaluateAll(pres => pres.map(pre => ({
      focusable: pre.getAttribute('tabindex') === '0' && pre.getAttribute('role') === 'group',
      name: pre.getAttribute('aria-label') ?? '',
    })));
    assert(blocks.length > 0 && blocks.every(block => block.focusable && /code$/i.test(block.name)),
      `${route} at ${width}: a code block is not a named focusable group (${JSON.stringify(blocks.slice(0, 3))})`);
    if (width === 360 && route.includes('/develop/')) {
      const first = page.locator('.md pre').first();
      await first.focus();
      assert(await first.evaluate(pre => document.activeElement === pre), 'A code block did not take keyboard focus');
      const before = await first.evaluate(pre => pre.scrollLeft);
      await page.keyboard.press('ArrowRight');
      // The browser scrolls it smoothly: on a busy machine nothing has moved yet after a fixed wait.
      let moved = before;
      for (let i = 0; i < 40 && moved <= before; i++) { await page.waitForTimeout(50); moved = await first.evaluate(pre => pre.scrollLeft); }
      assert(moved > before, 'A focused code block did not scroll with the keyboard');
    }
    return reading;
  };
  for (const width of [360, 390, 412, 700, 1024, 1440]) {
    // Guide prose and API prose: Installation reads like a guide, Navigation rail carries the
    // API tables and enough full lines of prose to measure.
    await measureAt(width, 'get-started/installation/');
    const api = await measureAt(width, 'components/navigation-rail/develop/');
    if (width === 1024) assert(api.toc === false, 'The table of contents shows below its breakpoint');
    if (width === 1440) {
      assert(api.toc === true, 'The table of contents is hidden at 1440 px');
      await page.locator('.doc-toc a').nth(1).click();
      await page.waitForTimeout(400);
      const landed = await page.evaluate(() => {
        const toc = document.querySelectorAll('.doc-toc a')[1]!;
        const heading = document.querySelector(toc.getAttribute('href')!)!;
        const box = heading.getBoundingClientRect();
        return box.top >= 0 && box.top < window.innerHeight;
      });
      assert(landed, 'A table-of-contents fragment no longer lands on its heading');
    }
    await page.screenshot({ animations: 'disabled', path: `${output}/docs-measure-${width}.png` });
  }
  // Enlarged text narrows the measure with it (ch grows with the font) and the page
  // still fits; the fragment still lands and the focus ring is reachable. The table
  // of contents is part of this, so this runs where it shows (above 1150 px).
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}components/button/develop/`);
  await page.locator('.component-hero h1').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: '.md { --fs-md: 20px; }' });
  const enlarged = await measureProse();
  assert(enlarged.fits && enlarged.longest <= 125, `Enlarged text overflows or its lines run long (${enlarged.longest} characters)`);
  await page.locator('.doc-toc a').first().focus();
  const focused = await page.evaluate(() => document.activeElement === document.querySelector('.doc-toc a'));
  assert(focused && enlarged.fits, 'Focus is lost or the page overflows with enlarged text');
  await page.screenshot({ animations: 'disabled', path: `${output}/docs-measure-enlarged.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}components/button/playground/`);
  await preview.getByRole('button', { name: 'Button', exact: true }).waitFor();
  await page.screenshot({ animations: 'disabled', path: `${output}/button-mobile.png`, fullPage: true });
  const overflow = await page.evaluate(() => [...document.querySelectorAll('body *')].map(element => ({ tag: element.tagName, class: element.className, width: element.getBoundingClientRect().width, right: element.getBoundingClientRect().right })).filter(item => item.right > innerWidth + 1));
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Mobile page overflows horizontally: ${JSON.stringify(overflow)}`);
  await switchView(true);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile code view overflows the page');
  await page.screenshot({ animations: 'disabled', path: `${output}/button-code-mobile.png`, fullPage: true });
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Core', exact: true }).click();
  await page.getByRole('heading', { name: 'Core', exact: true }).waitFor();
  await page.goto(base);
  await page.screenshot({ animations: 'disabled', path: `${output}/home-mobile.png`, fullPage: true });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile landing overflows');
  // The global footer now belongs to the home page only.
  assert(await page.locator('.site-footer').count() === 1, 'The home page has the footer once');
  await page.locator('.site-footer').getByRole('link', { name: 'Privacy', exact: true }).click();
  await page.waitForURL(`${base}privacy/`);
  await page.getByRole('heading', { level: 1, name: 'Privacy', exact: true }).waitFor();
  await page.goto(`${base}components/button/playground/`);
  assert(await page.locator('.site-footer').count() === 1, 'A component page has the footer once');
  assert(errors.length === 0, `Browser errors: ${errors.join('\n')}`);
  await checkPlaygroundLayout(context, base, output);
  await checkInputTargets(browser, base, output);
  await checkPageLayout(browser, base, output);
  console.log(`Browser checks passed. Screenshots: ${output}`);
} finally {
  await browser.close();
  server.stop(true);
}
