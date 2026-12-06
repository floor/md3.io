// A real first paint with deferred scripts held back, legacy links/storage, and the menu's keyboard path.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { resolveTheme, LEGACY_THEME_COLORS, THEME_STYLES, THEME_COLORS, THEME_CONTRASTS, themeChoices, isMoreColor } from '../src/shared/theme-choice';
import { contrastRatio } from '../src/shared/color';
import { choicePalette } from './theme-chooser-sheets';
import { loadAssetManifest } from '../src/server/assets';
const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: (await import('../server')).handleRequest });
const base = server.url.href.replace(/\/$/, '');
const output = 'analysis/theme-two-menus';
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
        if (document.querySelector('#content h1')?.getClientRects().length) state.__themeFrames.push({ theme: document.documentElement.dataset.theme, contrast: document.documentElement.dataset.themeContrast, primary: getComputedStyle(document.documentElement).getPropertyValue('--mtrl-sys-color-primary').trim(), background: getComputedStyle(document.body).backgroundColor, buttons: ['color-picker', 'theme-picker'].map(id => { const r = document.getElementById(id)!.getBoundingClientRect(); return { x:r.x,y:r.y,width:r.width,height:r.height }; }) });
        if (state.__themeFrames.length < 5) requestAnimationFrame(sample);
      }; requestAnimationFrame(sample);
    }, { name, linked, mode });
    const page = await context.newPage();
    await page.route(/\/dist\/.*\.js(?:\?|$)/, async route => { await new Promise(resolve => setTimeout(resolve, 1800)); await route.continue().catch(() => {}); });
    await page.goto(`${base}/components/${linked ? `?theme=${name}` : ''}`, { waitUntil: 'commit' });
    await page.waitForFunction(() => (window as unknown as { __themeFrames: unknown[] }).__themeFrames.length >= 5);
    const frames = await page.evaluate(() => (window as unknown as { __themeFrames: { theme: string; contrast: string; primary: string; buttons: { x:number;y:number;width:number;height:number }[] }[] }).__themeFrames);
    for (const frame of frames) {
      assert.equal(frame.theme, expected.theme, `${name}/${linked}: first frame theme`);
      assert.equal(frame.contrast, expected.contrast, `${name}/${linked}: first frame contrast`);
      assert.equal(frame.primary.toLowerCase(), palette.primary!.toLowerCase(), `${name}/${linked}: first frame primary`);
    }
    await page.waitForLoadState('load');
    const buttons = await page.locator('#color-picker, #theme-picker').evaluateAll(nodes => nodes.map(n => { const r=n.getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height}; }));
    assert.equal(buttons.length, 2, 'both picker buttons are server rendered');
    for (const frame of frames) {
      assert.deepEqual(frame.buttons, buttons, `${name}/${linked}: picker buttons never move during loading`);
      assert(frame.buttons.every(r => r.width > 0 && r.height > 0), 'both pickers visible before deferred scripts');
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
  await page.locator('#color-picker').focus();
  await page.keyboard.press('Enter');
  const colorMenu = page.locator('m-menu[anchor="color-picker"]');
  const menu = page.locator('m-menu[anchor="theme-picker"]');
  await colorMenu.locator('[role="menuitem"]').first().waitFor();
  assert.deepEqual(await colorMenu.locator(':scope > m-menu-item').evaluateAll(items => items.map(i => i.getAttribute('value'))), [...THEME_COLORS.filter(c => !isMoreColor(c)).map(c => `color:${c.id}`), null, 'group-more']);
  for (const color of THEME_COLORS) assert.match(await colorMenu.locator(`m-menu-item[value="color:${color.id}"]`).getAttribute('icon') ?? '', new RegExp(color.seed));
  // Native keyboard: Purple is first; Down then Enter chooses Blue directly.
  await page.waitForTimeout(900);
  await colorMenu.locator('[data-id="color:purple"]').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'blue-baseline');
  assert.match(await colorMenu.locator('m-menu-item[value="color:blue"]').getAttribute('icon') ?? '', /<path/);
  await page.locator('#theme-picker').click();
  await menu.locator('[role="menuitem"]').first().waitFor();
  assert.equal(await colorMenu.getAttribute('aria-label'), 'Color');
  assert.equal(await menu.getAttribute('aria-label'), 'Style and contrast');
  assert.deepEqual(await menu.locator(':scope > m-menu-item').evaluateAll(items => items.map(i => i.getAttribute('value'))), [...THEME_STYLES.map(s => `style:${s.id}`), null, 'group-contrast'], 'nine styles, divider, then Contrast');
  assert.equal(await menu.getByRole('separator').count(), 1);
  assert.equal(await menu.locator('m-menu-item[value^="group-"]').count(), 1, 'Contrast is the only submenu');
  const arrows = await menu.locator('[data-id="group-contrast"]').evaluateAll(items => items.map(item => { const after = getComputedStyle(item, '::after'); return { right: after.right, height: after.height, row: item.getBoundingClientRect().height, width: item.getBoundingClientRect().width, left: parseFloat(after.left) }; }));
  assert.equal(arrows.length, 1);
  for (const arrow of arrows) { assert.equal(arrow.right, '12px'); assert.equal(arrow.height, '24px'); assert.equal(arrow.row, 44, 'the compact two-line Contrast row: 4 + 20 + 16 + 4 (the owner chose the compact menu, 2026-12-03)'); assert(arrow.left > arrow.width / 2, 'submenu arrow trails its label'); }
  assert.equal(await menu.locator('m-menu-item[value="style:rainbow"]').getAttribute('disabled'), '');
  assert.equal(await menu.locator('m-menu-item[value="style:fruit-salad"]').getAttribute('disabled'), '');
  assert.equal(await menu.locator('m-menu-item[value="group-contrast"]').getAttribute('supporting-text'), 'Standard');
  await menu.locator('[data-id="style:vibrant"]').click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'blue-vibrant');
  await page.locator('#theme-picker').click();
  await menu.locator('[data-id="group-contrast"]').focus();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('menu', { name: 'Contrast', exact: true }).waitFor({ state: 'visible' });
  await page.waitForTimeout(900);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.documentElement.dataset.themeContrast === 'medium');
  await page.locator('#color-picker').click();
  await colorMenu.locator('[data-id="color:purple"]').click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'vibrant');
  await page.locator('#theme-picker').click();
  assert.equal(await menu.locator('m-menu-item[value="style:rainbow"]').getAttribute('disabled'), null);
  assert.equal(await menu.locator('m-menu-item[value="style:fruit-salad"]').getAttribute('disabled'), null);
  await menu.locator('[data-id="style:rainbow"]').click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'rainbow');
  // The chosen style is the menu's selected item, on its container color, and no style row has an icon
  // (the owner, 2026-12-03).
  await page.locator('#theme-picker').click();
  await menu.locator('.mtrl-menu__item--selected').first().waitFor();
  assert.deepEqual(await menu.locator('.mtrl-menu__item--selected').allTextContents().then(texts => texts.map(text => text.trim())), ['Rainbow'], 'the chosen style is the selected item');
  assert.equal(await menu.locator('m-menu-item[value^="style:"][icon]').count(), 0, 'no style row has an icon');
  await page.keyboard.press('Escape');
  await page.locator('#color-picker').click();
  await colorMenu.locator('[data-id="color:blue"]').click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'blue-baseline');
  assert.equal(await page.locator('html').getAttribute('data-theme-contrast'), 'medium', 'color changes keep contrast while normalizing purple-only styles');
  // Monochrome is the same for every color: a color chosen from it comes with Baseline (the owner, 2026-12-03).
  await page.locator('#theme-picker').click();
  await menu.locator('[data-id="style:monochrome"]').click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'blue-monochrome');
  await page.locator('#color-picker').click();
  await colorMenu.locator('[data-id="color:teal"]').click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'teal-baseline');
  assert.equal(await page.locator('html').getAttribute('data-theme-contrast'), 'medium', 'a color chosen from Monochrome keeps contrast');
  assert.deepEqual(await page.locator('pre[data-framework]').allTextContents(), figureSamples, 'property figures keep their small app-level snippets when the palette changes');
  await page.goto(`${base}/components/button/playground/?theme=blue-baseline&mode=light`);
  await page.waitForFunction(() => !!document.getElementById('generated-code')?.textContent);
  for (const framework of ['vanilla', 'html', 'react', 'solid', 'vue', 'svelte']) {
    await page.locator('m-chips.framework-chips').evaluate((host, framework) => host.dispatchEvent(new CustomEvent('change', { detail: { value: framework }, bubbles: true })), framework);
    assert.match(await page.locator('#generated-code').textContent() ?? '', /createSchemeByName\('#0061a4'/, `${framework}: full example seed`);
  }
  for (const mode of ['light', 'dark']) for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${base}/components/?theme=baseline&mode=${mode}&contrast=standard`);
    const positions = await page.locator('#color-picker, #theme-picker').evaluateAll(nodes => nodes.map(n => {const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));
    if (width >= 600) assert(positions[0]!.y+positions[0]!.h <= positions[1]!.y, 'Color stands above Style on the rail');
    else { assert.equal(positions[0]!.y,positions[1]!.y,'pickers are beside each other on phones'); assert(positions[0]!.x+positions[0]!.w<=positions[1]!.x); }
    for (const kind of ['color', 'theme']) {
      await page.locator(`#${kind}-picker`).click();
      await page.locator(`m-menu[anchor="${kind}-picker"] [role="menuitem"]`).first().waitFor({ state: 'visible' });
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${output}/${kind}-${mode}-${width}.png` });
      if (kind === 'theme') {
        await page.locator('m-menu[anchor="theme-picker"] [data-id="group-contrast"]').click();
        await page.getByRole('menu', { name: 'Contrast', exact: true }).waitFor({ state: 'visible' });
        await page.waitForTimeout(900);
        await page.screenshot({ path: `${output}/contrast-${mode}-${width}.png` });
        await page.keyboard.press('ArrowLeft');
        await page.getByRole('menu', { name: 'Contrast', exact: true }).waitFor({ state: 'hidden' });
      }
      await page.keyboard.press('Escape');
    }
  }
  for (const name of ['blue-baseline', 'green-vibrant', 'orange-content']) {
    await page.goto(`${base}/components/?theme=${name}&mode=light&contrast=standard`);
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
  console.log('Theme chooser: separate Color/Style menus, direct styles, Contrast submenu, keyboard, disabled styles, six framework code tabs and fifteen captures pass.');
} finally { await browser.close(); server.stop(true); }
