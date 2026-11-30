// A real first paint with deferred scripts held back, legacy links/storage, and the menu's keyboard path.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { resolveTheme, LEGACY_THEME_COLORS, THEME_STYLES, THEME_CONTRASTS, themeChoices } from '../src/shared/theme-choice';
import { contrastRatio } from '../src/shared/color';
import { choicePalette } from './theme-chooser-sheets';
import { loadAssetManifest } from '../src/server/assets';
const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: (await import('../server')).handleRequest });
const base = server.url.href.replace(/\/$/, '');
const output = 'analysis/theme-chooser';
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const rgb = (hex: string) => `rgb(${hex.slice(1).match(/../g)!.map(h => parseInt(h, 16)).join(', ')})`;
try {
  for (const style of THEME_STYLES) for (const suffix of ['', '-contrast']) {
    const path = `/dist/material/themes/${style.id}${suffix}.css`;
    const hashed = loadAssetManifest()[path];
    assert.ok(hashed, `hashed purple sheet ${style.id}${suffix}`);
    for (const url of [path, hashed]) assert.equal(await (await fetch(base + url)).text(), await Bun.file(`node_modules/material/dist/themes/${style.id}${suffix}.css`).text(), `served purple sheet ${url}`);
  }
  console.log('Served purple: 18/18 main and contrast sheets byte-for-byte identical to material.');
  let paints = 0;
  if (!process.env.SKIP_FIRST_PAINT) for (const [index, name] of [...THEME_STYLES.map(s => s.id), ...Object.keys(LEGACY_THEME_COLORS)].entries()) for (const linked of [false, true]) {
    const mode = index % 2 ? 'dark' : 'light';
    const expected = resolveTheme(name);
    const palette = choicePalette(themeChoices.find(c => c.theme === expected.theme)!, mode, expected.contrast);
    const context = await browser.newContext({ colorScheme: mode, reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
    await context.addInitScript(({ name, linked, mode }) => {
      localStorage.setItem('md3-site-mode', mode);
      localStorage.setItem('md3-preview-appearance', JSON.stringify({ theme: linked ? 'pink-baseline' : name, mode }));
      const state = window as unknown as { __themeFrames: unknown[] };
      state.__themeFrames = [];
      const sample = () => {
        if (document.querySelector('#content h1')?.getClientRects().length) state.__themeFrames.push({ theme: document.documentElement.dataset.theme, contrast: document.documentElement.dataset.themeContrast, primary: getComputedStyle(document.documentElement).getPropertyValue('--mtrl-sys-color-primary').trim(), background: getComputedStyle(document.body).backgroundColor });
        if (state.__themeFrames.length < 5) requestAnimationFrame(sample);
      }; requestAnimationFrame(sample);
    }, { name, linked, mode });
    const page = await context.newPage();
    await page.route(/\/dist\/.*\.js(?:\?|$)/, async route => { await new Promise(resolve => setTimeout(resolve, 1800)); await route.continue().catch(() => {}); });
    await page.goto(`${base}/components/${linked ? `?theme=${name}` : ''}`, { waitUntil: 'commit' });
    await page.waitForFunction(() => (window as unknown as { __themeFrames: unknown[] }).__themeFrames.length >= 5);
    const frames = await page.evaluate(() => (window as unknown as { __themeFrames: { theme: string; contrast: string; primary: string }[] }).__themeFrames);
    for (const frame of frames) {
      assert.equal(frame.theme, expected.theme, `${name}/${linked}: first frame theme`);
      assert.equal(frame.contrast, expected.contrast, `${name}/${linked}: first frame contrast`);
      assert.equal(frame.primary.toLowerCase(), palette.primary!.toLowerCase(), `${name}/${linked}: first frame primary`);
    }
    paints++;
    await context.close();
  }
  console.log(`First paint: ${paints}/40 saved names and links, five early frames each, scripts delayed 1800ms.`);
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${base}/components/button/`);
  await page.locator('.playground').first().waitFor();
  const figureSamples = await page.locator('pre[data-framework]').allTextContents();
  await page.locator('#theme-picker').click();
  const menu = page.locator('m-menu[anchor="theme-picker"]');
  await menu.locator('[role="menuitem"]').first().waitFor();
  const arrows = await menu.locator('[data-id^="group-"]').evaluateAll(items => items.map(item => { const after = getComputedStyle(item, '::after'); return { right: after.right, height: after.height, row: item.getBoundingClientRect().height, width: item.getBoundingClientRect().width, left: parseFloat(after.left) }; }));
  for (const arrow of arrows) { assert.equal(arrow.right, '12px'); assert.equal(arrow.height, '24px'); assert(arrow.row >= 48); assert(arrow.left > arrow.width / 2, 'submenu arrow trails its label'); }
  assert.equal(await menu.locator(':scope > m-menu-item').count(), 3, 'three named groups');
  assert.deepEqual(await menu.locator('m-menu-item[value^="group-"]').evaluateAll(items => items.map(i => [...i.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join('').trim())), ['Color', 'Style', 'Contrast']);
  // Native menu keyboard: first Color item opens with Right, then Blue is selected with Down/Enter.
  await page.waitForTimeout(900);
  await menu.locator('[role="menuitem"]').first().focus();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('menu', { name: 'Color', exact: true }).waitFor({ state: 'visible' });
  await page.waitForTimeout(900);
  await page.keyboard.press('ArrowDown');
  console.log('Keyboard focus:', await page.evaluate(() => { let el = document.activeElement; while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement; return el?.textContent; }));
  await page.keyboard.press('Enter');
  console.log('Chosen theme:', await page.locator('html').getAttribute('data-site-theme'));
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'blue-baseline');
  await page.locator('#theme-picker').click();
  assert.equal(await menu.locator('m-menu-item[value="style:rainbow"]').getAttribute('disabled'), '');
  assert.equal(await menu.locator('m-menu-item[value="style:fruit-salad"]').getAttribute('disabled'), '');
  assert.equal(await menu.locator('m-menu-item[value="group-color"]').getAttribute('supporting-text'), 'Blue');
  assert.equal(await menu.locator('m-menu-item[value="group-contrast"]').getAttribute('supporting-text'), 'Standard');
  await page.keyboard.press('Escape');
  assert.deepEqual(await page.locator('pre[data-framework]').allTextContents(), figureSamples, 'property figures keep their small app-level snippets when the palette changes');
  await page.goto(`${base}/components/button/playground/?theme=blue-baseline&mode=light`);
  await page.waitForFunction(() => !!document.getElementById('generated-code')?.textContent);
  for (const framework of ['vanilla', 'html', 'react', 'solid', 'vue', 'svelte']) {
    await page.locator('m-chips.framework-chips').evaluate((host, framework) => host.dispatchEvent(new CustomEvent('change', { detail: { value: framework }, bubbles: true })), framework);
    assert.match(await page.locator('#generated-code').textContent() ?? '', /createSchemeByName\('#0061a4'/, `${framework}: full example seed`);
  }
  for (const mode of ['light', 'dark']) for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${base}/components/?theme=baseline&mode=${mode}`);
    await page.locator('#theme-picker').click();
    await page.locator('m-menu[anchor="theme-picker"] [role="menuitem"]').first().waitFor({ state: 'visible' });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${output}/menu-${mode}-${width}.png` });
    for (const group of ['Color', 'Style', 'Contrast']) {
      await page.locator(`m-menu[anchor="theme-picker"] [data-id="group-${group.toLowerCase()}"]`).click();
      await page.getByRole('menu', { name: group, exact: true }).waitFor({ state: 'visible' });
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${output}/menu-${group.toLowerCase()}-${mode}-${width}.png` });
      await page.keyboard.press('ArrowLeft');
      await page.getByRole('menu', { name: group, exact: true }).waitFor({ state: 'hidden' });
    }
    await page.keyboard.press('Escape');
  }
  for (const name of ['blue-baseline', 'green-vibrant', 'orange-content']) {
    await page.goto(`${base}/components/?theme=${name}&mode=light`);
    const choice = themeChoices.find(c => c.theme === name)!;
    await page.waitForFunction(theme => document.documentElement.dataset.theme === theme, name);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mtrl-sys-color-primary').trim()), choicePalette(choice, 'light', 'standard').primary);
    await page.screenshot({ path: `${output}/components-${name}.png` });
  }
  assert.deepEqual(errors, [], 'no page errors');
  await context.close();
  // All shipped selectors, both on :root and on a nested light/dark scope under root contrast.
  const probeContext = await browser.newContext();
  const probe = await probeContext.newPage();
  await probe.goto(base + '/components/');
  await probe.evaluate(async () => {
    const map = JSON.parse(document.getElementById('theme-sheets')!.textContent!);
    await Promise.all(Object.entries(map).map(([name, hash]) => new Promise<void>((resolve, reject) => {
      const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = `/dist/material/themes/${name}.${(hash as string[])[0]}.css`;
      link.onload = () => resolve(); link.onerror = () => reject(new Error(link.href)); document.head.append(link);
      const contrastHash = (hash as (string | null)[])[1];
      if (contrastHash) { const extra = document.createElement('link'); extra.rel = 'stylesheet'; extra.href = `/dist/material/themes/${name}-contrast.${contrastHash}.css`; document.head.append(extra); }
    })));
  });
  await probe.waitForFunction(() => [...document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]')].every(link => !!link.sheet));
  let measured = 0, worst = { ratio: 21, at: '' };
  for (const choice of themeChoices) for (const mode of ['light', 'dark'] as const) for (const contrast of THEME_CONTRASTS) {
    const palette = choicePalette(choice, mode, contrast);
    const measuredRoles = await probe.evaluate(({ theme, mode, contrast }) => {
      const root = document.documentElement;
      root.dataset.theme = theme; root.dataset.themeMode = mode; root.dataset.themeContrast = contrast;
      const scope = document.body.appendChild(document.createElement('div'));
      scope.dataset.theme = theme; scope.dataset.themeMode = mode; scope.dataset.themeContrast = contrast;
      const roles = ['primary', 'secondary', 'tertiary'].flatMap(n => [n+'-container', 'on-'+n+'-container']);
      const read = (el: Element) => Object.fromEntries(roles.map(role => [role, getComputedStyle(el).getPropertyValue('--mtrl-sys-color-'+role).trim().toLowerCase()]));
      const result = [read(root), read(scope)]; scope.remove(); return result;
    }, { theme: choice.theme, mode, contrast });
    for (const roles of measuredRoles) for (const name of ['primary', 'secondary', 'tertiary']) {
      const fill = name+'-container', ink = 'on-'+name+'-container';
      assert.equal(roles[fill], palette[fill], `${choice.theme}/${mode}/${contrast}: rendered ${fill}`);
      assert.equal(roles[ink], palette[ink], `${choice.theme}/${mode}/${contrast}: rendered ${ink}`);
      const ratio = contrastRatio(roles[fill]!, roles[ink]!)!;
      assert(ratio >= 4.5);
      if (ratio < worst.ratio) worst = { ratio, at: `${choice.theme}/${mode}/${contrast}/${name}` };
      measured++;
    }
  }
  await probeContext.close();
  console.log(`Rendered container contrast: ${measured} pairs (root and nested scope); worst ${worst.ratio.toFixed(6)}:1 (${worst.at}).`);
  console.log('Theme chooser: keyboard, names, current choices, disabled styles, six framework code tabs and nineteen captures pass.');
} finally { await browser.close(); server.stop(true); }
