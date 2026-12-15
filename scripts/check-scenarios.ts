// Every published component's playground (and every add-on's), once at Default and once per named scenario. Each load
// must report ready, show the normalized state on every control, and put that same
// state's snippet in the code panel, with no console error and no failed response.
// Custom and an unknown id are not part of this loop.
import { chromium } from 'playwright';
import { openSettings, showCode } from './panel-driver';
import { handleRequest } from '../server';
import { componentCode, componentSlugs, components, initialComponentState, normalizeComponentState } from '../src/shared/components';
import { addonSlugs, componentPlaygroundHref } from '../src/shared/addons';
import { isHiddenComponent } from '../src/shared/visibility';

// The published site's components: one not published yet (scaffold) is reviewed under `bun run dev`, not here.
const playgroundSlugs = [...componentSlugs.filter(slug => !isHiddenComponent(slug)), ...addonSlugs];
const skipped = componentSlugs.filter(slug => isHiddenComponent(slug));
if (skipped.length) console.log(`scenarios: not published, not checked here: ${skipped.join(', ')}`);

const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const base = server.url.toString();
const browser = await chromium.launch({ headless: true });
let loads = 0;
function assert(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
try {
  // A fresh context: theme baseline, mode light, vanilla code.
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  // The states below are Baseline's: the site opens in Monochrome (2026-11-30), so the style is chosen first.
  await context.addInitScript(() => { if (!localStorage.getItem('md3-preview-appearance')) localStorage.setItem('md3-preview-appearance', JSON.stringify({ theme: 'baseline' })); });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors: string[] = [];
  // The page hears the preview frame too: Playwright reports a same-origin frame's uncaught
  // errors on the page that owns it, so one listener covers what the spec asks for.
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  const frame = page.frameLocator('#preview');
  /** What every named control shows on the page, read the way a person sees it. */
  function readShown(keys: readonly string[]) {
    return page.evaluate(names => Object.fromEntries(names.map(key => {
      // Shell metadata can share a name (notably description); read only playground controls.
      const playground = document.querySelector('#configuration')!.closest('.playground')!;
      const elements = [...playground.querySelectorAll<Element>(`[name="${key}"]`)];
      const checkboxes = elements.filter((element): element is HTMLInputElement => element instanceof HTMLInputElement && element.type === 'checkbox');
      if (checkboxes.length) return [key, checkboxes[0]!.checked];
      // The pilot's Button page renders its toggles as m-switch hosts, whose
      // checked state is a property of the host element.
      const mswitch = elements.find((element): element is HTMLElement & { checked: boolean } => element instanceof HTMLElement && element.tagName === 'M-SWITCH');
      if (mswitch) return [key, mswitch.checked];
      const radio = elements.find(element => element instanceof HTMLInputElement && element.type === 'radio' && element.checked);
      if (radio) return [key, (radio as HTMLInputElement).value];
      const first = elements[0];
      // A material host's value can be a number (the slider's); the form reads text.
      return [key, String(first instanceof HTMLSelectElement ? first.value : (first as HTMLInputElement | undefined)?.value ?? '')];
    })), [...keys]);
  }
  for (const slug of playgroundSlugs) {
    for (const scenario of [null, ...components[slug].scenarios]) {
      const where = `${slug}${scenario ? `/?scenario=${scenario.id}` : ''}`;
      errors.length = 0;
      await page.goto(new URL(`${componentPlaygroundHref(slug)}${scenario ? `?scenario=${scenario.id}` : ''}`, base).href);

      await openSettings(page);
      await page.getByRole('status').filter({ hasText: 'Ready to try' }).waitFor();
      await frame.locator('#stage > *').first().waitFor();
      assert(await page.locator('.device__bar').count() === 0, `${where}: playgrounds must not show a device chooser`);
      assert(errors.length === 0, `${where}: ${errors.join('\n')}`);
      const state = normalizeComponentState(slug, { ...initialComponentState(slug), ...(scenario?.options ?? {}) });
      if (components[slug].scenarios.length) {
        // (a) A component with scenarios has the section: select and description from it.
        const selected = await page.locator('#scenario').evaluate(el => String((el as HTMLElement & { value?: unknown }).value ?? ''));
        assert(selected === (scenario?.id ?? 'default'), `${where}: the Scenario select shows "${selected}"`);
        // The pilot's material panel shows the select alone; the native panels keep
        // the description line under it.
        if (await page.locator('.playground--material').count()) {
          assert((await page.locator('#scenario-description').count()) === 0, `${where}: the material panel shows a scenario description`);
        } else {
          const description = await page.locator('#scenario-description').textContent();
          assert(description === (scenario?.description ?? 'The options this playground starts with.'), `${where}: the scenario description reads ${JSON.stringify(description)}`);
        }
      } else {
        // (b) A component without named scenarios still has the Scenario row, with Default
        // and Custom only: with no Reset, Default is the way back on every page.
        assert((await page.locator('.scenario-setup').count()) === 1, `${where}: a component without scenarios has no Scenario section`);
        const offered = await page.locator('m-select#scenario m-select-option').evaluateAll(options => options.map(option => option.getAttribute('value')));
        assert(JSON.stringify(offered) === JSON.stringify(['default', 'custom']), `${where}: the scenario select offers ${JSON.stringify(offered)}, expected Default and Custom`);
        const selected = await page.locator('#scenario').evaluate(el => String((el as HTMLElement & { value?: unknown }).value ?? ''));
        assert(selected === 'default', `${where}: the Scenario select shows "${selected}"`);
      }
      const shown = await readShown([...components[slug].controls.map(control => control.key), 'theme', 'mode']);
      for (const control of components[slug].controls) {
        const expected = control.kind === 'toggle' ? state[control.key] === true : String(state[control.key]);
        assert(shown[control.key] === expected, `${where}: ${control.key} shows ${JSON.stringify(shown[control.key])}, expected ${JSON.stringify(expected)}`);
      }
      assert(shown.theme === state.theme && shown.mode === state.mode, `${where}: the appearance is not baseline, light`);
      const code = await page.locator('#generated-code').textContent();
      assert(code === componentCode(slug, state), `${where}: the code panel does not match the state`);
      // Styled, not just linked: every component root the preview shows must carry its
      // stylesheet's computed style, and every menu an opener raises must come up as an
      // elevated surface, not a bare list. The toolbar pilot lost both at once by
      // borrowing a FAB and a menu without linking their styles. Only roots with an
      // unambiguous unstyled signature are judged: without its stylesheet a FAB renders
      // fully transparent. Menus are judged open, below, because they join the DOM then.
      const findings: string[] = [];
      const unstyledRoots = await frame.locator('#stage, #stage *').evaluateAll((nodes, roots) => {
        const unstyled = new Set<string>();
        for (const node of nodes) {
          if (!(node instanceof HTMLElement)) continue;
          for (const root of roots) {
            if (node.classList.contains(root) && getComputedStyle(node).backgroundColor === 'rgba(0, 0, 0, 0)') unstyled.add(root);
          }
        }
        return [...unstyled];
      }, ['mtrl-fab', 'mtrl-extended-fab']);
      for (const root of unstyledRoots) findings.push(`${root} is on the stage with a transparent background`);
      // Buttons only: a combobox input also carries aria-haspopup, but it raises a
      // listbox, never a menu, and clicking a readonly input is not what is being checked.
      // A trigger that already says expanded is not clicked: the popup is the state the
      // click would produce. A dialog stays the dialog's own open state. Any other popup
      // is the element its opener names with aria-controls. A menu surface still has to
      // finish opening. An opener that names nothing falls back to that menu surface.
      const openers = frame.locator('button[aria-haspopup]');
      for (let index = 0; index < await openers.count(); index++) {
        const opener = openers.nth(index);
        if (!(await opener.isEnabled())) continue;
        const popup = await opener.getAttribute('aria-haspopup');
        const expanded = (await opener.getAttribute('aria-expanded')) === 'true';
        if (!expanded) await opener.click();
        if (popup === 'dialog') {
          const dialog = frame.locator('dialog[open]').first();
          let shown = true;
          try { await dialog.waitFor({ state: 'visible', timeout: 1000 }); }
          catch { shown = false; }
          if (!shown) findings.push('a dialog popup is not shown');
          else await frame.locator('body').press('Escape');
          continue;
        }
        const outcome = await opener.evaluate(button => new Promise<{ kind: 'menu' | 'other' | 'hidden' | 'fallback'; background?: string; shadow?: string }>(resolve => {
          const isVisible = (element: Element) => {
            let current: Element | null = element;
            while (current) {
              const style = getComputedStyle(current);
              if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false;
              if (style.display !== 'contents' && current.getClientRects().length === 0) return false;
              const root = current.getRootNode();
              current = current.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
            }
            return true;
          };
          const menuSettled = (element: Element) => {
            if (!element.classList.contains('mtrl-menu') || !isVisible(element)) return false;
            const rect = element.getBoundingClientRect();
            return rect.height > 0 && element.getAnimations().every(animation => animation.playState !== 'running');
          };
          const menuStyle = (element: Element) => {
            const style = getComputedStyle(element);
            return { background: style.backgroundColor, shadow: style.boxShadow };
          };
          const named = () => {
            const id = button.getAttribute('aria-controls');
            if (!id) return null;
            const root = button.getRootNode();
            const found = (root instanceof Document || root instanceof ShadowRoot) ? root.getElementById(id) : null;
            return found ?? button.ownerDocument.getElementById(id);
          };
          const fallbackMenu = () => {
            const visit = (node: Element): Element | null => {
              if (menuSettled(node)) return node;
              if (node.shadowRoot) for (const child of node.shadowRoot.children) { const found = visit(child); if (found) return found; }
              for (const child of node.children) { const found = visit(child); if (found) return found; }
              return null;
            };
            return visit(button.ownerDocument.body);
          };
          const start = performance.now();
          const tick = () => {
            const target = named();
            if (target?.classList.contains('mtrl-menu') && menuSettled(target)) return resolve({ kind: 'menu', ...menuStyle(target) });
            if (target && !target.classList.contains('mtrl-menu') && isVisible(target)) return resolve({ kind: 'other' });
            const menu = target ? null : fallbackMenu();
            if (menu) return resolve({ kind: 'menu', ...menuStyle(menu) });
            if (performance.now() - start > 1000) return resolve({ kind: target ? 'hidden' : 'fallback' });
            requestAnimationFrame(tick);
          };
          tick();
        }));
        if (outcome.kind === 'menu') {
          if (outcome.background === 'rgba(0, 0, 0, 0)') findings.push('a menu opened with no surface background');
          if (outcome.shadow === 'none') findings.push('a menu opened with no elevation');
          await frame.locator('body').press('Escape');
          try { await frame.locator('.mtrl-menu').first().waitFor({ state: 'detached', timeout: 1000 }); }
          catch { /* Removed or not, the next page load reclaims the frame. */ }
          continue;
        }
        if (outcome.kind === 'other') {
          await frame.locator('body').press('Escape');
          continue;
        }
        // Named popup that stayed hidden, including one already expanded. An opener
        // that names nothing keeps today's rule: a menu or listbox that does not
        // show fails, and so does an opener that already said expanded.
        if (outcome.kind === 'hidden' || expanded || popup === 'true' || popup === 'listbox') findings.push('a menu popup is not shown');
        await frame.locator('body').press('Escape');
      }
      assert(findings.length === 0, `${where}: ${findings.join('; ')}`);
      loads++;
    }
  }
  // Slider links load the named scenario even when they carry the old control keys.
  errors.length = 0;
  await page.goto(`${base}components/slider/playground/?scenario=baseline-volume&presentation=expressive&variant=range`);
  await openSettings(page);
  await page.getByRole('status').filter({ hasText: 'Ready to try' }).waitFor();
  await frame.getByRole('slider').first().waitFor();
  const linkedSlider = await readShown(['variant', 'configuration']);
  assert(linkedSlider.variant === 'baseline' && linkedSlider.configuration === 'standard',
    'slider: old control parameters changed the linked Baseline volume scenario');
  assert(await frame.getByRole('slider').count() === 1, 'slider: the linked scenario should have one handle');
  assert(errors.length === 0, `slider/baseline-volume: ${errors.join('\n')}`);

  // The search scenario's clear button (spec section 6): it shows only while the field has
  // a value, and an empty field must not keep a button to focus.
  await page.goto(`${base}components/text-field/playground/?scenario=search`);
  await openSettings(page);
  await page.getByRole('status').filter({ hasText: 'Ready to try' }).waitFor();
  // A CSS locator, not a role one: a hidden button leaves the accessibility tree, and a
  // role locator would wait for it to come back instead of reporting it hidden.
  const field = frame.locator('input.mtrl-text-field__input');
  const clear = frame.locator('button.mtrl-text-field__trailing-icon');
  assert(await clear.isVisible(), 'text-field/search: the clear button is hidden while the field has a value');
  await clear.click();
  assert((await field.inputValue()) === '', 'text-field/search: the clear button did not empty the field');
  assert((await clear.evaluate(element => getComputedStyle(element).display)) === 'none', 'text-field/search: the empty field still displays the clear button');
  assert((await clear.boundingBox()) === null, 'text-field/search: the clear button still takes space on an empty field');
  await field.fill('Trail');
  assert(await clear.isVisible(), 'text-field/search: the clear button did not come back with a value');
  // (c) `?scenario=` with an unknown id on a page without named scenarios: its Scenario
  // row (Default and Custom) reports it like any page — the unknown-scenario status, the
  // parameter dropped from the address — and the controls are the Default ones, with no
  // console error. The page is the first component whose scenarios array is empty; when
  // every component has scenarios there is no such page, so the block prints one line.
  const noScenario = playgroundSlugs.find(slug => !components[slug].scenarios?.length);
  if (noScenario) {
    errors.length = 0;
    await page.goto(new URL(`${componentPlaygroundHref(noScenario)}?scenario=x`, base).href);

    await openSettings(page);
    // Wait for the ready round-trip without matching a status text: a scenario message would
    // pass a "not loading" wait and must fail the assertion below, not the wait.
    await page.waitForFunction(() => document.querySelector('#playground-status')?.textContent !== 'Loading preview…');
    // Every page has the Scenario row now (Default and Custom at least), so an unknown
    // id is reported and dropped from the address as on the pages with named scenarios.
    const status = await page.locator('#playground-status').textContent();
    assert(status === 'Unknown scenario. Showing Default.', `${noScenario}/?scenario=x: the status reads ${JSON.stringify(status)}`);
    assert(new URL(page.url()).searchParams.get('scenario') === null, `${noScenario}/?scenario=x: the address kept the unknown scenario`);
    const initial = initialComponentState(noScenario);
    const shown = await readShown(components[noScenario].controls.map(control => control.key));
    for (const control of components[noScenario].controls) {
      const expected = control.kind === 'toggle' ? initial[control.key] === true : String(initial[control.key]);
      assert(shown[control.key] === expected, `${noScenario}/?scenario=x: ${control.key} shows ${JSON.stringify(shown[control.key])}, expected ${JSON.stringify(expected)}`);
    }
    assert(errors.length === 0, `${noScenario}/?scenario=x: ${errors.join('\n')}`);
  } else {
    console.log('check-scenarios: no page without scenarios; block (c) skipped');
  }
  // The button's toggle controls: the selected state reaches the preview, the vanilla
  // panel, and the element panel.
  errors.length = 0;
  await page.goto(`${base}components/button/playground/?scenario=favorite`);
  await openSettings(page);
  await page.getByRole('status').filter({ hasText: 'Ready to try' }).waitFor();
  const favorite = frame.locator('#stage button');
  assert(await favorite.getAttribute('aria-pressed') === 'true', 'button/favorite: the preview is not pressed');
  assert((await favorite.getAttribute('class'))?.includes('mtrl-button--selected') === true, 'button/favorite: the preview is not selected');
  const vanilla = await page.locator('#generated-code').textContent();
  assert(vanilla?.includes('toggle: true') === true && vanilla.includes('selected: true'), 'button/favorite: the vanilla panel does not show the selected toggle');
  // The Button page's framework picker is material's chip set (Factory is the vanilla entry).
  const frameworkChip = (name: string) => page.locator('m-chips.framework-chips').getByRole('gridcell', { name, exact: true });
  await frameworkChip('Web Components').click();
  const html = await page.locator('#generated-code').textContent();
  assert(html?.includes('<m-button selected variant="filled" size="s" shape="round" toggle>Favorite</m-button>') === true, `button/favorite: the element panel reads ${JSON.stringify(html)}`);
  // The framework tab opens the code view. The click is on the live preview, and the
  // code it checks is the vanilla panel.
  await frameworkChip('Factory').click();
  await showCode(page, false);
  await favorite.click();
  await page.waitForFunction(() => {
    const selected = document.querySelector<HTMLElement & { checked?: boolean }>('m-switch[name="selected"]');
    return selected?.checked === false && document.querySelector<HTMLElement & { value?: string }>('#scenario')?.value === 'custom';
  });
  assert(await page.locator('m-switch[name="selected"]').evaluate(el => (el as HTMLElement & { checked?: boolean }).checked === false), 'button/favorite: the Selected control stayed checked after a click');
  assert(await page.locator('#scenario').evaluate(el => String((el as HTMLElement & { value?: unknown }).value ?? '')) === 'custom', 'button/favorite: the scenario stayed on Favorite after a click');
  const afterClick = await page.locator('#generated-code').textContent();
  assert(afterClick?.includes('selected: true') !== true, 'button/favorite: the code still says selected: true after a click');
  assert(await favorite.getAttribute('aria-pressed') === 'false', 'button/favorite: the preview stayed pressed after a click');
  await page.locator('#control-variant').click();
  // The option label is the value itself, lowercase, as the native panel's
  // select wrote it.
  await page.getByRole('option', { name: 'text', exact: true }).click();
  await page.waitForFunction(() => {
    const toggle = document.querySelector<HTMLElement & { disabled?: boolean; checked?: boolean }>('m-switch[name="toggle"]');
    const button = document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('#stage button');
    return toggle?.disabled === true && toggle.checked === false && !!button && !button.hasAttribute('aria-pressed');
  });
  assert(await favorite.getAttribute('aria-pressed') === null, 'button/favorite: a text button is still a toggle');
  assert(errors.length === 0, `button/favorite: ${errors.join('\n')}`);
  // Old state keys (e.g. ?hiking=true) must load quietly with no error and no unknown banner.
  errors.length = 0;
  await page.goto(`${base}components/chips/playground/?hiking=true`);
  await openSettings(page);
  await page.getByRole('status').filter({ hasText: 'Ready to try' }).waitFor();
  assert(await page.locator('#playground-status').textContent() === 'Ready to try', 'chips/?hiking=true: status is not Ready to try');
  assert(errors.length === 0, `chips/?hiking=true: ${errors.join('\n')}`);
  console.log(`Scenario checks passed: ${loads} loads over ${playgroundSlugs.length} components and add-ons.`);
} finally {
  await browser.close();
  server.stop(true);
}
