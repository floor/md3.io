// Every example's code is its whole scene's (the owner, 2026-12-26: "can we see the real code of the whole scene"): each
// component its figure shows, the rules that place it, and what it does (src/server/scene-code.ts, data/scenes).
import { authoredHtml } from '../src/server/authored-html';
import { treeCodes } from '../src/server/tree-code';
import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { figuresOf, playgroundCodePayload, PLAYGROUND_PAGES } from '../src/server/component-properties';
import { isScene } from '../src/server/scene-code';
import { layoutCodes } from '../src/server/builder';
import { ids, startOf } from '../src/shared/builder';

const ROOT = resolve(import.meta.dir, '..'), SCENES = resolve(ROOT, 'data/scenes');
const figures = PLAYGROUND_PAGES.flatMap(slug => figuresOf(slug).map(figure => ({ ...figure, name: `${slug} ${figure.at}` })));
const scenes = figures.filter(({ html }) => /^<div class="/.test(html));
const scriptOf = (html: string) => html.split('<script type="module">')[1] ?? '';

describe("an example's code is its whole scene", () => {
  test('it has every component its figure shows', () => {
    // One a script draws is counted by the element its code writes: its figure has the scene around it.
    const short = figures.filter(({ markup, html }) => (markup.includes('<md3-catalog-') ? isScene(markup, html) && !/^<div class="/.test(html) : isScene(markup, html, true)));
    expect(short.map(({ name }) => name)).toEqual([]);
    expect(scenes.length).toBeGreaterThan(120);
  });

  test('a group shown together has every one of its values', () => {
    const empty: string[] = [];
    for (const slug of PLAYGROUND_PAGES) {
      const { groups } = JSON.parse(readFileSync(resolve(ROOT, `data/overview/${slug}.json`), 'utf8')) as { groups: { key: string; set?: boolean }[] };
      for (const { key } of groups.filter(group => group.set)) {
        const html = playgroundCodePayload(slug, `property-${key}-set-code`)?.codes.find(code => code.framework === 'html')?.html.replace(/<[^>]*>/g, '') ?? '';
        if (/&lt;m-list&gt;\s*&lt;\/m-list&gt;/.test(html)) empty.push(`${slug} ${key}`);
      }
    }
    expect(empty).toEqual([]);
  });

  test("a rule for a component's part is in it", () => {
    const heating = scenes.filter(({ markup }) => markup.includes('data-fields-app="home"'));
    expect(heating.length).toBeGreaterThan(0);
    for (const { codes } of heating) for (const [framework, code] of Object.entries(codes)) expect(code).toContain(framework === 'vanilla' ? '.mtrl-list .mtrl-list__trailing' : 'm-list::part(trailing)');
  });

  test('no word of the site is in it', () => {
    const ours = scenes.filter(({ codes }) => Object.values(codes).some(code => /property-|md3-catalog|data-playground|is-live|shadowrootmode/.test(code)));
    expect(ours.map(({ name }) => name)).toEqual([]);
  });

  test('its drawings and its icons come from their files, which are there to download', () => {
    const inside = figures.filter(({ codes }) => Object.values(codes).some(code => /<svg|="[^"\n]*\n[^"]*"/.test(code)));
    expect(inside.map(({ name }) => name)).toEqual([]);
    const maps = scenes.filter(({ markup }) => markup.includes('class="property-town"'));
    expect(maps.length).toBeGreaterThan(1);
    for (const { name, codes } of maps) for (const code of Object.values(codes)) {
      expect(code, name).toContain("import romeMap from './rome-map.svg?raw'; // https://md3.io/assets/playground/rome-map.svg\n");
      for (const [, file] of code.matchAll(/ from '\.\/([\w/-]+\.svg)\?raw'/g)) expect(existsSync(resolve(ROOT, file!.startsWith('icons/') ? '' : 'assets/playground', file!)), file!).toBe(true);
    }
  });

  test('an element of drawings only is filled as its framework does, one line for all that share them', () => {
    const pin = '<span class="pin"><svg viewBox="0 0 28 36"><path d="M14 36C10 28 1 22 1 13.5a13 13 0 0 1 26 0C27 22 18 28 14 36Z"/></svg></span>';
    const markup = `<div class="app"><div data-pins="bars">${pin}${pin}</div><p title="One\nTwo">Two bars</p></div>`;
    const page = { css: '', script: '', calls: [], icons: [] };
    const { react, solid, vue, svelte } = treeCodes(markup, { page });
    expect(authoredHtml(markup, '', page)).toContain("for (const element of app.querySelectorAll('.pin')) element.innerHTML = mapPin;");
    expect(react).toContain('<span className="pin" dangerouslySetInnerHTML={{ __html: mapPin }} />');
    expect(solid).toContain('<span class="pin" innerHTML={mapPin} />');
    expect(vue).toContain('<span class="pin" v-html="mapPin"></span>');
    expect(svelte).toContain('<span class="pin">{@html mapPin}</span>');
    expect(react).toContain('title="One&#10;Two"');
  });

  test('an app that does something has its script, and the script finds its parts', () => {
    const wrong: string[] = [];
    for (const { name, markup, html } of scenes) {
      const app = /data-(?:wait|snack|tip|menu|fields)-app="[^"]*"/.exec(markup)?.[0];
      if (app && !/^ {2}function /m.test(scriptOf(html))) wrong.push(`${name}: ${app} has no script`);
      const page = html.split('<style>')[0]!;
      for (const [, hook] of scriptOf(html).matchAll(/querySelector(?:All)?\('\[(data-[\w-]+)[\]="]/g)) if (!page.includes(hook!)) wrong.push(`${name}: its script looks for ${hook}`);
      for (const [, key] of scriptOf(html).matchAll(/\bdataset\?\.(\w+)/g)) {
        const hook = `data-${key!.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`;
        if (!page.includes(` ${hook}`)) wrong.push(`${name}: its script looks for ${hook}`);
      }
    }
    // Parts only some of the scenes that share a script have, which it allows for.
    expect(wrong.filter(text => !/data-(stays-(show|left)|fab-field|queue)$/.test(text))).toEqual([]);
  });

  test('every script is of a scene, and starts with a function on its element', () => {
    // The layout builder's too: a list and a detail is one of its scaffolds.
    const all = [...scenes.map(({ html }) => html), layoutCodes(startOf('list-detail', ids())).html!].map(scriptOf).join('\n');
    for (const file of readdirSync(SCENES).filter(name => name.endsWith('.js'))) {
      const start = /^(?:export )?function (\w+)\(app(?:, signal)?\) \{$/m.exec(readFileSync(resolve(SCENES, file), 'utf8'))?.[1];
      expect(start, file).toBeDefined();
      expect(all.includes(`  ${start}(`), `${file} is of no scene`).toBe(true);
    }
  });

  test('all a script listens to ends with the signal its framework aborts', () => {
    for (const file of readdirSync(SCENES).filter(name => name.endsWith('.js'))) {
      const script = readFileSync(resolve(SCENES, file), 'utf8');
      const listens = script.match(/(?<!signal\?)\.addEventListener\(/g)?.length ?? 0, ends = script.match(/\bsignal \}\)/g)?.length ?? 0;
      expect(ends, file).toBe(listens);
      if (/setInterval|new \w+Observer/.test(script)) expect(script, file).toContain("signal?.addEventListener('abort'");
    }
  });

  test('Solid keeps what waits in a hidden element, and starts the script once its components are there', () => {
    const waiting = scenes.filter(({ html }) => /<template[ >]/.test(html.split('<script')[0]!));
    expect(waiting.length).toBeGreaterThan(4);
    for (const { name, codes } of waiting) {
      expect(codes.solid, name).not.toMatch(/<\/?template/);
      expect(codes.solid, name).toMatch(/<div hidden[ >]/);
      expect(codes.react, name).toMatch(/<template[ >]/);
    }
    for (const { name, codes } of scenes) if (codes.solid!.includes('onMount(')) expect(codes.solid, name).toContain('onMount(() => queueMicrotask(() => {');
  });

  test("a script finds a button's words by themselves: a framework may write marks of its own before them", () => {
    for (const file of readdirSync(SCENES).filter(name => name.endsWith('.js'))) expect(readFileSync(resolve(SCENES, file), 'utf8'), file).not.toMatch(/\.firstChild\b/);
  });

  test('a menu names an opener the scene has, or none', () => {
    const lost = scenes.filter(({ html }) => { const id = /<m-menu[^>]* anchor="([^"]+)"/.exec(html)?.[1]; return id && !html.includes(` id="${id}"`); });
    expect(lost.map(({ name }) => name)).toEqual([]);
  });

  test("a sentence keeps the spaces around its marked words", () => {
    const { codes } = scenes.find(({ html }) => html.includes('<u>Go before nine</u>'))!;
    for (const code of Object.values(codes)) expect(code).toContain('Fish from the harbour on Saturday morning. <u>Go before nine</u>, it is gone by ten.');
  });

  test('photos decoded after their page is gone bring no album back', async () => {
    const decodes: { album: string; done: () => void }[] = [];
    const albums = ['Lake', 'Forest'].map(name => ({ dataset: { album: name }, hidden: false, querySelectorAll: () => [{ decode: () => new Promise<void>(done => { decodes.push({ album: name, done }); }) }] }));
    const rail = Object.assign(new EventTarget(), { value: 'Lake' }), parts: Record<string, unknown> = { 'm-navigation-rail': rail, 'm-app-bar': { setAttribute() {} }, '[data-state="wait"]': { hidden: false } };
    const app = { querySelector: (selector: string) => parts[selector], querySelectorAll: () => albums };
    const openAlbums = new Function(`${readFileSync(resolve(SCENES, 'open-albums.js'), 'utf8')}\nreturn openAlbums;`)() as (app: unknown, signal?: AbortSignal) => void;
    // React's Strict Mode: set up, stopped, set up again; then another album is chosen, and is the first to be ready.
    const first = new AbortController();
    openAlbums(app, first.signal);
    first.abort();
    openAlbums(app, new AbortController().signal);
    rail.dispatchEvent(new CustomEvent('change', { detail: { value: 'Forest' } }));
    for (const album of ['Forest', 'Lake']) {
      for (const decode of decodes.filter(one => one.album === album)) decode.done();
      await Bun.sleep(0);
      expect(albums.filter(one => !one.hidden).map(one => one.dataset.album)).toEqual(['Forest']);
    }
    expect(decodes.length).toBe(3);
  });

  test('a framework starts the script with its signal, and what the reader changes is a starting value', () => {
    const markup = '<div class="app"><m-switch checked aria-label="Wi-Fi"></m-switch><m-menu anchor="more"></m-menu></div>';
    const { react, vue } = treeCodes(markup, { page: { css: '', script: 'function count(app, signal) {\n}', calls: ['count'], icons: [] } });
    expect(react).toContain('count(root.current, stop.signal);\n    return () => stop.abort();');
    expect(react).toContain('<Switch defaultChecked ariaLabel="Wi-Fi" />');
    expect(react).toContain('<Menu anchor="more" />');
    expect(vue).toContain('onBeforeUnmount(() => stop.abort());');
    expect(vue).toContain('<MSwitch default-checked aria-label="Wi-Fi" />');
  });
});
