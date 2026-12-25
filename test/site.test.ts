import { isHiddenComponent } from '../src/shared/visibility';
import { describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { handleRequest } from '../server';
import { ELEMENT_CSS } from '../src/server/assets';
import { docGroups, installSpecifier, PACKAGE_MANAGERS, renderDocument } from '../src/server/content';
import { buttonConfig, defaults, normalizeState } from '../src/shared/button';
import { components, componentSlugs, componentCode, elementConfig, initialComponentState, normalizeComponentState } from '../src/shared/components';
import { checkboxChildChecked, checkboxEditClearsCheckedSet } from '../src/shared/content/checkbox';
import { symbolByFile, symbols } from '../src/shared/icons';
import { frameworkCode } from '../src/shared/frameworks';
import { elementMeta } from '../src/server/elements-meta';

const get = (path: string, method = 'GET') => handleRequest(new Request(`http://localhost${path}`, { method }));
describe('site routes and documentation', () => {
  test('landing, catalog, playground, and docs render', async () => {
    // The scaffold's component page moved to Core (2026-12-22); its preview stays.
    for (const path of ['/', '/components/', '/core/', ...componentSlugs.flatMap(slug => [...slug === 'scaffold' ? [] : [`/components/${slug}/`], `/preview/${slug}/`])]) {
      const response = await get(path);
      expect(response.status).toBe(200);
      expect(await response.text()).toContain('<!doctype html>');
    }
    // Every component's page and preview, one after another: more than a test's usual five seconds on a busy machine.
  }, 20_000);
  test('the header is the logo and the navigation: no section crumb, no brand dot', async () => {
    // The "/ <section>" after the logo and the dot after "material" are gone; the page's
    // eyebrow and the sidebar's label still name the section. The logo link keeps a name.
    for (const path of ['/core/', '/get-started/installation/', '/components/button/']) {
      const html = await (await get(path)).text();
      expect(html.match(/<m-top-app-bar [^>]*class="([^"]*)"/)?.[1], path).toBe('header');
      expect(html, path).not.toContain('header__sep');
      expect(html, path).not.toContain('header__section');
      expect(html, path).not.toContain('brand-dot');
      expect(html, path).toContain('<a slot="leading" class="header__logo" href="/" aria-label="material, home">');
    }
  });
  test('each component reference is its Develop tab, linked to its playground', async () => {
    // A component not published yet keeps its former address (src/shared/visibility.ts).
    for (const slug of componentSlugs.filter(slug => !isHiddenComponent(slug))) {
      const old = await get(`/docs/components/${slug}/`);
      expect([slug, old.status, old.headers.get('Location')]).toEqual([slug, 301, `/components/${slug}/develop/`]);
      expect(await (await get(`/components/${slug}/develop/`)).text()).toContain(`href="/components/${slug}/"`);
    }
  }, 20_000);
  test('every listed document renders', async () => {
    for (const group of docGroups) for (const item of group.items) {
      const response = await get(item.href);
      expect(response.status).toBe(200);
      expect(await response.text()).toContain('class="md"');
    }
  });
  test('headings, relative links, and the old sheet link are routable', () => {
    const document = renderDocument('navigation-drawer')!;
    expect(document.html).toContain('/components/bottom-sheet/develop/');
    expect(document.html).toContain('/components/menu/develop/');
    for (const heading of document.toc) expect(document.html).toContain(`id="${heading.id}"`);
  });
  test('installSpecifier names the next dist-tag for a prerelease', () => {
    expect(installSpecifier('3.0.0-next.0')).toBe('material@next');
    expect(installSpecifier('3.0.0')).toBe('material');
    expect(installSpecifier('3.1.0-next.2')).toBe('material@next');
  });
  test('an install block gives the command of each package manager, npm chosen', () => {
    const html = renderDocument('installation')!.html;
    const text = html.replace(/<[^>]+>/g, '');
    const specifier = installSpecifier(JSON.parse(readFileSync('node_modules/material/package.json', 'utf8')).version as string);
    for (const { command } of PACKAGE_MANAGERS) expect(text).toContain(`${command} ${specifier}`);
    expect(text).not.toContain('material@next');
    // One material button group per manager, each with its own selected and all four in order.
    const groups = [...html.matchAll(/<m-button-group ([^>]*)>([\s\S]*?)<\/m-button-group>/g)];
    expect(groups.map(m => [/data-package-manager="(\w+)"/.exec(m[1]!)?.[1], /\bvalue="(\w+)"/.exec(m[1]!)?.[1]]))
      .toEqual(PACKAGE_MANAGERS.map(({ id }) => [id, id]));
    for (const [, attributes, body] of groups) {
      for (const attribute of ['class="doc-install__switch"', 'kind="connected"', 'selection="single"', 'required', 'aria-label="Package manager"']) expect(attributes).toContain(attribute);
      expect([...body!.matchAll(/<m-button-group-item value="(\w+)">\1<\/m-button-group-item>/g)].map(m => m[1])).toEqual(['bun', 'npm', 'pnpm', 'yarn']);
    }
    expect(html).not.toContain('doc-install__option');
    expect(html).not.toContain('language-install');
  });
  test('a page tells the CDN to leave its addresses alone: material@3.21.1 is a command, not an email', async () => {
    for (const path of ['/', '/components/chips/develop/', '/components/text-field/', '/blog/material-3-21-0/', '/no-such-page/']) {
      const html = await (await get(path)).text(), body = html.slice(html.indexOf('<body')), from = body.indexOf('<!--email_off-->'), to = body.indexOf('<!--/email_off-->');
      expect(body.slice(0, from), path).toMatch(/^<body[^>]*>\s*$/);
      expect(body.slice(to), path).toMatch(/^<!--\/email_off-->\s*<\/body>\s*<\/html>\s*$/);
      expect(body.match(/email_off/g)?.length, path).toBe(2);
    }
  });
  test('the homepage and getting started install the specifier for the installed version', async () => {
    const specifier = installSpecifier(JSON.parse(readFileSync('node_modules/material/package.json', 'utf8')).version as string);
    const visible = (html: string) => html.replace(/<[^>]+>/g, '');
    const home = visible(await (await get('/')).text());
    const started = visible(renderDocument('installation')!.html);
    for (const { command } of PACKAGE_MANAGERS) {
      expect(home).toContain(`${command} ${specifier}`);
      expect(started).toContain(`${command} ${specifier}`);
    }
  });

  test('unknown documents and private paths are not served', async () => {
    for (const path of ['/docs/components/missing/', '/package.json', '/.git/config', '/styles/..%2Fpackage.json', '/dist/private.map']) {
      expect((await get(path)).status).toBe(404);
    }
  });
  test('redirects preserve query strings and HEAD has no body', async () => {
    const redirect = await get('/components/button?size=l');
    expect(redirect.status).toBe(308);
    expect(redirect.headers.get('Location')).toBe('/components/button/?size=l');
    const head = await get('/components/button/', 'HEAD');
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
    expect((await get('/', 'POST')).status).toBe(405);
  });
  test('the removed Showcase, and the Examples before it, answer 301 to the components', async () => {
    for (const from of ['/showcase/', '/showcase/settings/', '/showcase/settings/frame/vue/', '/examples/', '/examples/settings/?framework=react']) {
      const response = await get(from);
      expect(response.status, from).toBe(301);
      expect(response.headers.get('Location'), from).toBe('/components/');
    }
  });
  // Retired on 2026-10-02 for the button group; back on 2026-12-03 with material 3.17's opt-in element.
  test('the old segmented button docs URL redirects to its Develop tab', async () => {
    const response = await get('/docs/components/segmented-button/');
    expect(response.status).toBe(301);
    expect(response.headers.get('Location')).toBe('/components/segmented-button/develop/');
  });
  test('the text field slug redirects from textfield to text-field', async () => {
    for (const [from, to] of [['/components/textfield/', '/components/text-field/'], ['/preview/textfield/', '/preview/text-field/'], ['/docs/components/textfield/', '/components/text-field/develop/']] as const) {
      const response = await get(`${from}?theme=ocean`);
      expect(response.status).toBe(301);
      expect(response.headers.get('Location')).toBe(`${to}?theme=ocean`);
    }
  });
});
describe('preview configuration and generated code', () => {
  test('untrusted preview state is normalized', () => {
    const state = normalizeState({ variant: 'invalid', size: 'huge', icon: '__proto__', theme: '../../file', text: 'a'.repeat(200), disabled: 'false' });
    expect(state.variant).toBe(defaults.variant);
    expect(state.icon).toBe('none');
    expect(state.theme).toBe('baseline');
    expect(state.text).toHaveLength(80);
    expect(state.disabled).toBe(false);
  });
  test('copied code uses the same config as the live preview and safely quotes text', () => {
    const state = normalizeComponentState('button', { text: 'Say "hello"\n</script>', icon: 'heart', disabled: true, size: 'xl', theme: 'ocean', mode: 'dark' });
    const source = componentCode('button', state);
    expect(source).toContain("createSchemeByName('#0061a4'");
    expect(source).toContain("variant: 'tonal-spot', mode: 'dark', contrast: 0");
    expect(source).toContain("import favoriteIcon from './icons/favorite.svg?raw';");
    // The icons are imports: bind each imported name to its file's SVG.
    const imports = [...source.matchAll(/^import (\w+) from '\.\/icons\/([\w-]+)\.svg\?raw';$/gm)];
    const names = imports.map(m => m[1]!);
    const values = imports.map(m => symbolByFile(m[2]!));
    const literal = source.split('createButton(')[1]!.split(');')[0]!;
    const actual = new Function(...names, `return (${literal})`)(...values);
    expect(actual).toEqual(components.button.config(state));
  });
  test('an empty label has an accessible fallback', () => {
    expect(buttonConfig(normalizeState({ text: '', icon: 'download' })).ariaLabel).toBe('download');
  });
  test('action-specific values cannot escape the supported controls', () => {
    const state = normalizeComponentState('extended-fab', { size: 'xl', width: 'narrow', icon: '__proto__', theme: '../private', disabled: 'false' });
    expect(state.size).toBe('small');
    expect(state.width).toBe('fixed');
    expect(state.icon).toBe('edit');
    expect(state.theme).toBe('baseline');
    expect(state.disabled).toBe(false);
  });
  test('API-only FAB states are included in the copied example', () => {
    const code = componentCode('extended-fab', { ...initialComponentState('extended-fab'), collapsed: true, lowered: true });
    expect(code).toContain('extendedFab.collapse();');
    expect(code).toContain('extendedFab.lower();');
  });
});


describe('list anatomy playground', () => {
  test('structural entries retain data IDs and copied code matches the configured anatomy', () => {
    const state = normalizeComponentState('list', { ...initialComponentState('list'), lines: '3', leading: 'image', trailing: 'control', subheader: true, overline: true, dividers: 'inset', count: '5', selection: 'multi', fifth: true, disableLast: true });
    const config = components.list.config(state);
    expect(config.items.filter(item => item.kind === 'divider')).toHaveLength(4);
    expect(config.items.filter(item => item.id).map(item => item.id)).toEqual(['1', '2', '3', '4', '5']);
    expect(config.initialSelection).toEqual(['1', '5']);
    expect(config.items.at(-1)?.disabled).toBe(true);
    const code = componentCode('list', state);
    const literal = code.split('const list = createList(')[1]!.split(');')[0]!;
    expect(new Function(`return (${literal})`)()).toEqual(config);
    expect(code).toContain("list.element.removeEventListener('click', onListAction)");
    expect(code).toContain('Replace the demo image paths');
  });
  test('one-line examples omit text slots without losing their configured values', () => {
    const state = normalizeComponentState('list', { ...initialComponentState('list'), lines: '1', overline: true, supportingText: 'Keep this for later' });
    expect(components.list.config(state).items[0]?.supportingText).toBeUndefined();
    expect(components.list.config(state).items[0]?.overline).toBeUndefined();
    expect(state.supportingText).toBe('Keep this for later');
    expect(state.hasSupporting).toBe(false);
  });
});


describe('search scenarios', () => {
  test('only the closed messages bar is offered', () => {
    expect(components.search.scenarios.map(item => item.id)).toEqual(['messages']);
    const scenario = components.search.scenarios[0];
    if (!scenario) throw new Error('missing messages');
    const state = normalizeComponentState('search', { ...initialComponentState('search'), ...scenario.options });
    const config = components.search.config(state);
    expect(config.placeholder).toBe('Search your messages');
    expect(config.value).toBe('');
    expect(config.suggestions).toEqual([]);
    expect(config.initialState).toBe('bar');
    expect(config.viewMode).toBe('docked');
    expect(config.trailingItems).toEqual([{ id: 'mic', type: 'icon', content: symbols.mic, ariaLabel: 'Voice search' }]);
    expect(state.searchContentDefault).toBe(false);
    const element = elementConfig('search', state);
    expect(element.trailingItems).toBeUndefined();
    expect(element.trailingIcon).toBe(symbols.mic);
    expect(element.trailingLabel).toBe('Voice search');
    expect(element.open).toBeUndefined();
    const html = frameworkCode('html', elementMeta('search')!, element, { theme: 'baseline', mode: 'light' });
    expect(html).toContain('trailing-icon');
    const choose = components.search.controls.find(control => control.key === 'searchSet');
    expect(choose?.options).toEqual(['default', 'messages']);
    const def = initialComponentState('search');
    expect(def.searchSet).toBe('default');
    expect(def.searchContentDefault).toBe(true);
    expect(components.search.config(def).placeholder).toBe('Search places');
    expect(components.search.config(def).suggestions).toEqual(['Paris', 'London', 'Lisbon', 'Tokyo']);
    expect(components.search.config(def).trailingItems).toBeUndefined();
  });
});

describe('navigation rail active icon', () => {
  const withActiveIcon = (config: Record<string, unknown>): Record<string, unknown> => {
    const items = config.items;
    if (!Array.isArray(items)) return config;
    return {
      ...config,
      items: items.map(item => item && typeof item === 'object' && 'id' in item && item.id === 'inbox' ? { ...item, activeIcon: 'filled-inbox' } : item),
    };
  };
  test('the element tabs write selected-icon from activeIcon, and the default rail has none', () => {
    const state = initialComponentState('navigation-rail');
    const config = elementConfig('navigation-rail', state);
    const html = frameworkCode('html', elementMeta('navigation-rail')!, config, { theme: 'baseline', mode: 'light' });
    const react = frameworkCode('react', elementMeta('navigation-rail')!, config, { theme: 'baseline', mode: 'light' });
    expect(html).not.toContain('selected-icon');
    expect(react).not.toContain('selectedIcon');
    expect(componentCode('navigation-rail', state)).not.toContain('activeIcon');
    const shown = withActiveIcon(config);
    const shownHtml = frameworkCode('html', elementMeta('navigation-rail')!, shown, { theme: 'baseline', mode: 'light' });
    const shownReact = frameworkCode('react', elementMeta('navigation-rail')!, shown, { theme: 'baseline', mode: 'light' });
    expect(shownHtml).toContain('selected-icon="filled-inbox"');
    expect(shownHtml).not.toContain('items[].activeIcon');
    expect(shownReact).toContain('selectedIcon="filled-inbox"');
  });
});

test('date picker clearing and partial ranges stay reproducible in View code', () => {
  const empty = normalizeComponentState('datepicker', { ...initialComponentState('datepicker'), value: '', endDate: '' });
  expect(empty.value).toBe('');
  expect(components.datepicker.config(empty).value).toBeUndefined();
  const partial = normalizeComponentState('datepicker', { ...empty, range: true, value: '2026-09-22' });
  expect(components.datepicker.config(partial).value).toBe('2026-09-22');
  const code = componentCode('datepicker', empty);
  expect(code).toContain("import 'material/styles/datepicker'");
  expect(code).not.toContain('MutationObserver');
});

test('a string attribute given true is present and empty', () => {
  const html = frameworkCode('html', elementMeta('navigation-rail')!, {
    ariaLabel: 'Mail',
    items: [
      { id: 'inbox', label: 'Inbox', icon: 'inbox', badge: 8, active: true },
      { id: 'sent', label: 'Sent', icon: 'send', badge: '999+' },
      { id: 'rooms', label: 'Rooms', icon: 'groups', badge: true },
      { id: 'favorites', label: 'Favorites', icon: 'heart', disabled: true },
    ],
  }, { theme: 'baseline', mode: 'light' });
  expect(html).toContain('badge="8"');
  expect(html).toContain('badge="999+"');
  expect(html).toContain('badge=""');
  expect(html).not.toContain('badge="true"');
  expect(html).toContain(' disabled>');
  expect(html).not.toContain('disabled="true"');
});

describe('icon button scenarios', () => {
  const rows = [
    ['favorite', 'standard', 'heart', 'Favorite', 's'],
    ['reservation-date', 'tonal', 'calendarToday', 'Choose a date', 's'],
    ['browse-albums', 'outlined', 'chevronRight', 'More albums', 's'],
    ['raise-hand', 'tonal', 'frontHand', 'Raise hand', 'm'],
    ['stop-timer', 'filled', 'stop', 'Stop', 'xl'],
  ] as const;
  test('each figure is one icon button, unselected, with its own glyph', () => {
    expect(components['icon-button'].scenarios.map(item => item.id)).toEqual(rows.map(([id]) => id));
    for (const [id, variant, icon, label, size] of rows) {
      const scenario = components['icon-button'].scenarios.find(item => item.id === id);
      if (!scenario) throw new Error(`missing icon button scenario ${id}`);
      const state = normalizeComponentState('icon-button', { ...initialComponentState('icon-button'), ...scenario.options });
      const config = components['icon-button'].config(state);
      expect(config.variant).toBe(variant);
      expect(config.icon).toBe(symbols[icon]);
      expect(config.ariaLabel).toBe(label);
      expect(config.selected).toBe(false);
      expect(config.toggle).toBe(id === 'favorite');
      expect(config.size).toBe(size);
      expect(scenario.description).not.toContain('shown selected');
    }
    expect(components['icon-button'].scenarios.find(item => item.id === 'favorite')?.description).toBe('A heart for marking a restaurant a favorite: outlined until someone chooses it, and filled once they have.');
  });
});

describe('button group scenarios', () => {
  test('the default items stay Bold, Italic and Underline', () => {
    const config = components['button-group'].config(initialComponentState('button-group'));
    expect(config.selection).toBe('multi');
    expect(config.buttons).toEqual([
      { value: 'bold', ariaLabel: 'Bold', text: 'Bold', selected: true },
      { value: 'italic', ariaLabel: 'Italic', text: 'Italic', selected: true },
      { value: 'underline', ariaLabel: 'Underline', text: 'Underline' },
    ]);
    expect(config.ariaLabel).toBe('Text formatting');
  });
  test('select size and price are the figure’s items, with the figure’s selection', () => {
    const apply = (id: string) => {
      const scenario = components['button-group'].scenarios.find(item => item.id === id);
      if (!scenario) throw new Error(`missing button group scenario ${id}`);
      const state = normalizeComponentState('button-group', { ...initialComponentState('button-group'), ...scenario.options });
      return { state, config: components['button-group'].config(state) };
    };
    const sizes = apply('select-size');
    expect(sizes.config.kind).toBe('connected');
    expect(sizes.config.selection).toBe('single');
    expect(sizes.config.buttons?.map(item => [item.text, item.selected === true])).toEqual([['8oz', true], ['12oz', false], ['16oz', false]]);
    const price = apply('price');
    expect(price.config.selection).toBe('multi');
    expect(price.config.buttons?.map(item => [item.text, item.selected === true])).toEqual([['$', true], ['$$', true], ['$$$', false], ['$$$$', false]]);
    const html = frameworkCode('html', elementMeta('button-group')!, elementConfig('button-group', sizes.state), { theme: 'baseline', mode: 'light' });
    expect(html).toContain('<m-button-group-item value="8oz" aria-label="8oz" selected>');
    expect(html).not.toContain('Not yet exposed');
  });
});

describe('split button scenarios', () => {
  const apply = (id: string) => {
    const scenario = components['split-button'].scenarios.find(item => item.id === id);
    if (!scenario) throw new Error(`missing split button scenario ${id}`);
    const state = normalizeComponentState('split-button', { ...initialComponentState('split-button'), ...scenario.options });
    return { scenario, state, config: components['split-button'].config(state) };
  };
  test('the default menu is still Save as, Save a copy, Download', () => {
    const config = components['split-button'].config(initialComponentState('split-button'));
    expect(config.items?.map(item => 'text' in item ? item.text : item.type)).toEqual(['Save as…', 'Save a copy', 'Download']);
  });
  test('playback speed and slideshow stay closed, with the figure’s items', () => {
    expect(components['split-button'].scenarios.map(item => item.id)).toEqual(['playback-speed', 'slideshow', 'enamel-mugs']);
    const speed = apply('playback-speed');
    expect(speed.config.variant).toBe('tonal');
    expect(speed.config.text).toBe('1.5x');
    expect(speed.config.icon).toBeUndefined();
    expect(speed.config.items?.map(item => 'text' in item ? item.text : '')).toEqual(['0.5x', '1x', '1.5x', '2x']);
    expect(speed.scenario.description).toBe('Someone watching a video sets playback to 1.5x, or opens the menu for a slower or faster speed.');
    expect(speed.scenario.description).not.toContain('Not yet exposed');
    const show = apply('slideshow');
    expect(show.config.variant).toBe('filled');
    expect(show.scenario.description).toBe('Someone presenting starts the slideshow, or opens the menu for presenter view and where to begin.');
    expect(show.config.text).toBe('Slideshow');
    expect(show.config.icon).toBe(symbols.playCircle);
    const last = show.config.items?.at(-1);
    expect(last && 'text' in last && last.text).toBe('Start slideshow');
    expect(last && 'icon' in last && last.icon).toBe(symbols.playCircle);
    const vanilla = componentCode('split-button', show.state);
    expect(vanilla).toContain('playCircleIcon');
    expect(vanilla).not.toContain('.expand()');
    const html = frameworkCode('html', elementMeta('split-button')!, elementConfig('split-button', speed.state), { theme: 'baseline', mode: 'light' });
    expect(html).toContain('1.5x');
    expect(html).toContain('0.5x');
    expect(html).not.toContain('expand()');
  });
});

describe('fab scenario', () => {
  test('compose is a pencil, and the default stays the add icon', () => {
    expect(components.fab.scenarios.map(item => item.id)).toEqual(['small-baseline', 'compose', 'create', 'add']);
    const scenario = components.fab.scenarios.find(item => item.id === 'compose')!;
    const state = normalizeComponentState('fab', { ...initialComponentState('fab'), ...scenario.options });
    expect(components.fab.config(initialComponentState('fab')).icon).toBe(symbols.add);
    expect(components.fab.config(state).icon).toBe(symbols.edit);
    expect(components.fab.config(state).ariaLabel).toBe('Compose');
    expect(components.fab.config(state).position).toBe('bottom-right');
  });
});

describe('extended fab scenarios', () => {
  const apply = (id: string) => {
    const scenario = components['extended-fab'].scenarios.find(item => item.id === id);
    if (!scenario) throw new Error(`missing extended fab scenario ${id}`);
    const state = normalizeComponentState('extended-fab', { ...initialComponentState('extended-fab'), ...scenario.options });
    return components['extended-fab'].config(state);
  };
  test('the default pill still has its pencil and Compose', () => {
    const config = components['extended-fab'].config(initialComponentState('extended-fab'));
    expect(config.text).toBe('Compose');
    expect(config.icon).toBe(symbols.edit);
    expect(config.variant).toBe('primary-container');
  });
  test('each figure is the pill, and Save draft has no icon', () => {
    expect(components['extended-fab'].scenarios.map(item => item.id)).toEqual(['baseline', 'compose', 'check-out', 'publish', 'new-task', 'find-flights', 'save-draft', 'add-to-basket']);
    expect(apply('compose').variant).toBe('tertiary-container');
    expect(apply('compose').icon).toBe(symbols.edit);
    expect(apply('check-out').text).toBe('Check out');
    expect(apply('check-out').icon).toBe(symbols.shoppingCart);
    expect(apply('check-out').variant).toBe('tertiary-container');
    expect(apply('check-out').position).toBeUndefined();
    expect(apply('publish').text).toBe('Publish');
    expect(apply('publish').icon).toBe(symbols.arrowUpward);
    expect(apply('new-task').text).toBe('New task');
    expect(apply('new-task').icon).toBe(symbols.add);
    expect(apply('find-flights').text).toBe('Find flights');
    expect(apply('find-flights').icon).toBe(symbols.flight);
    expect(apply('find-flights').variant).toBe('primary');
    const draft = apply('save-draft');
    expect(draft.text).toBe('Save draft');
    expect(draft.icon).toBeUndefined();
    expect(componentCode('extended-fab', normalizeComponentState('extended-fab', { ...initialComponentState('extended-fab'), icon: 'none', text: 'Save draft' }))).not.toContain('icon:');
  });
});

describe('fab menu scenarios', () => {
  const apply = (id: string) => {
    const scenario = components['fab-menu'].scenarios.find(item => item.id === id);
    if (!scenario) throw new Error(`missing fab menu scenario ${id}`);
    const state = normalizeComponentState('fab-menu', { ...initialComponentState('fab-menu'), ...scenario.options });
    return { scenario, state, config: components['fab-menu'].config(state) };
  };
  test('the default is still Reply, Forward and Favorite, and it is closed', () => {
    const state = initialComponentState('fab-menu');
    const config = components['fab-menu'].config(state);
    expect(config.items.map(item => item.text)).toEqual(['Reply', 'Forward', 'Favorite']);
    expect(config.ariaLabel).toBe('Reply options');
    expect(componentCode('fab-menu', state)).not.toContain('fabMenu.open()');
    expect(elementConfig('fab-menu', state).open).toBe(false);
  });
  test('each menu is the figure’s items, open in every tab', () => {
    const music = apply('new-music');
    expect(music.config.color).toBe('tertiary');
    expect(music.config.items.map(item => item.text)).toEqual(['New playlist', 'New collection', 'New station']);
    expect(music.config.items.map(item => item.icon)).toEqual([symbols.musicNote, symbols.libraryMusic, symbols.radio]);
    const photos = apply('photo-categories');
    expect(photos.config.color).toBe('primary');
    expect(photos.config.items.map(item => item.text)).toEqual(['Pets', 'Landscapes', 'Food', 'People', 'Nature']);
    const share = apply('share');
    expect(share.config.items.map(item => item.text)).toEqual(['Email', 'Message', 'Shared folder']);
    for (const { state } of [music, photos, share]) {
      expect(state.open).toBe(true);
      expect(componentCode('fab-menu', state)).toContain('fabMenu.open()');
      const html = frameworkCode('html', elementMeta('fab-menu')!, elementConfig('fab-menu', state), { theme: 'baseline', mode: 'light' });
      expect(html).toMatch(/\sopen[\s=>]/);
      expect(html).not.toContain('Not yet exposed');
      const react = frameworkCode('react', elementMeta('fab-menu')!, elementConfig('fab-menu', state), { theme: 'baseline', mode: 'light' });
      expect(react).toMatch(/\sopen[\s=>]/);
    }
  });
});

describe('fab menu open', () => {
  const code = (framework: 'html' | 'react' | 'vue' | 'svelte' | 'solid', open: boolean) => {
    const config = { ...elementConfig('fab-menu', initialComponentState('fab-menu')), open };
    return frameworkCode(framework, elementMeta('fab-menu')!, config, { theme: 'baseline', mode: 'light' });
  };
  test('a closed menu writes no open attribute and no gap', () => {
    for (const framework of ['html', 'react', 'vue', 'svelte', 'solid'] as const) {
      const source = code(framework, false);
      expect(source).not.toContain('Not yet exposed');
      expect(source).not.toMatch(/\sopen[\s=>]/);
    }
  });
  test('every element tab declares the menu open from the config', () => {
    for (const framework of ['html', 'react', 'vue', 'svelte', 'solid'] as const) {
      const source = code(framework, true);
      expect(source).toMatch(/\sopen[\s=>]/);
      expect(source).not.toContain('Not yet exposed');
    }
  });
});

describe('checkbox checked children', () => {
  const initial = () => initialComponentState('checkbox');
  const html = (input: Record<string, unknown> = {}) => {
    const state = normalizeComponentState('checkbox', { ...initial(), ...input });
    return frameworkCode('html', elementMeta('checkbox')!, elementConfig('checkbox', state), { theme: 'baseline', mode: 'light' });
  };
  test('an absent set leaves the default and the named scenarios on their own mix', () => {
    const state = initial();
    expect(state.checkedChildren).toBeUndefined();
    expect(checkboxChildChecked(state, 'tomato')).toBe(true);
    expect(checkboxChildChecked(state, 'pickles')).toBe(false);
    const code = componentCode('checkbox', state);
    expect(code).toContain("{ label: 'Tomato', value: 'tomato', checked: true }");
    expect(code).toContain("{ label: 'Pickles', value: 'pickles' }");
    expect(code).not.toContain("{ label: 'Pickles', value: 'pickles', checked: true }");
    expect(html()).toContain('Not yet exposed by the element: children.');
    const burger = normalizeComponentState('checkbox', { ...state, ...components.checkbox.scenarios.find(scenario => scenario.id === 'burger-additions')!.options });
    const email = normalizeComponentState('checkbox', { ...state, ...components.checkbox.scenarios.find(scenario => scenario.id === 'email-frequency')!.options });
    expect(burger.checkedChildren).toBeUndefined();
    expect(email.checkedChildren).toBeUndefined();
    expect(checkboxChildChecked(burger, 'tomato')).toBe(true);
    expect(checkboxChildChecked(burger, 'pickles')).toBe(false);
    expect(checkboxChildChecked(email, 'weekly')).toBe(true);
    expect(checkboxChildChecked(email, 'daily')).toBe(false);
    expect(componentCode('checkbox', email)).toContain("{ label: 'Weekly', value: 'weekly', checked: true }");
    expect(componentCode('checkbox', email)).not.toContain("{ label: 'Daily', value: 'daily', checked: true }");
  });
  test('a stored mix is what the code lists, and the element tabs still cannot write the children', () => {
    const state = normalizeComponentState('checkbox', { ...initial(), checkedChildren: 'pickles,lettuce' });
    expect(state.checkedChildren).toBe('pickles,lettuce');
    expect(checkboxChildChecked(state, 'pickles')).toBe(true);
    expect(checkboxChildChecked(state, 'lettuce')).toBe(true);
    expect(checkboxChildChecked(state, 'tomato')).toBe(false);
    const code = componentCode('checkbox', state);
    expect(code).toContain("{ label: 'Pickles', value: 'pickles', checked: true }");
    expect(code).toContain("{ label: 'Lettuce', value: 'lettuce', checked: true }");
    expect(code).not.toContain("{ label: 'Tomato', value: 'tomato', checked: true }");
    expect(html({ checkedChildren: 'pickles,lettuce' })).toContain('Not yet exposed by the element: children.');
  });
  test('checked and unchecked replace the stored set', () => {
    const checked = normalizeComponentState('checkbox', { ...initial(), state: 'checked', checkedChildren: 'lettuce' });
    expect(checked.checkedChildren).toBe('pickles,tomato,lettuce,cheese');
    expect(checkboxChildChecked(checked, 'pickles')).toBe(true);
    const unchecked = normalizeComponentState('checkbox', { ...initial(), state: 'unchecked', checkedChildren: 'lettuce' });
    expect(unchecked.checkedChildren).toBe('__none__');
    expect(checkboxChildChecked(unchecked, 'lettuce')).toBe(false);
    // Back to mixed with the field cleared, as a State edit does: Tomato again, not the old mix.
    expect(checkboxEditClearsCheckedSet('state')).toBe(true);
    const mixed = normalizeComponentState('checkbox', { ...initial(), state: 'indeterminate' });
    expect(mixed.checkedChildren).toBeUndefined();
    expect(checkboxChildChecked(mixed, 'tomato')).toBe(true);
    expect(checkboxChildChecked(mixed, 'lettuce')).toBe(false);
  });
  test('a new option set or leaving the family drops the stored set', () => {
    expect(checkboxEditClearsCheckedSet('familySet')).toBe(true);
    expect(checkboxEditClearsCheckedSet('family')).toBe(true);
    expect(checkboxEditClearsCheckedSet('label')).toBe(false);
    const email = normalizeComponentState('checkbox', { ...initial(), familySet: 'email-frequency', checkedChildren: 'pickles,lettuce' });
    expect(email.checkedChildren).toBeUndefined();
    expect(checkboxChildChecked(email, 'weekly')).toBe(true);
    expect(checkboxChildChecked(email, 'pickles')).toBe(false);
    const alone = normalizeComponentState('checkbox', { ...initial(), family: false, checkedChildren: 'lettuce' });
    expect(alone.checkedChildren).toBeUndefined();
    // A mix made on that option set still belongs to it.
    const burger = normalizeComponentState('checkbox', { ...initial(), familySet: 'burger-additions', checkedChildren: 'pickles' });
    expect(burger.checkedChildren).toBe('pickles');
    expect(checkboxChildChecked(burger, 'pickles')).toBe(true);
    expect(checkboxChildChecked(burger, 'tomato')).toBe(false);
  });
});

describe('framework code for the overlay elements', () => {
  const code = (slug: Parameters<typeof initialComponentState>[0], framework: 'html' | 'react' | 'vue' | 'svelte' | 'solid', input: Record<string, unknown> = {}) => {
    const state = normalizeComponentState(slug, { ...initialComponentState(slug), ...input });
    return frameworkCode(framework, elementMeta(slug)!, elementConfig(slug, state), { theme: 'baseline', mode: 'light' });
  };
  test('a dialog opens from its trigger, and its actions and close event close it', () => {
    const html = code('dialog', 'html');
    expect(html).toContain('<m-button id="dialog-trigger" variant="tonal">Open dialog</m-button>');
    expect(html).toContain("document.querySelector('#dialog-trigger').addEventListener('click', () => dialog.show());");
    expect(html).toContain(`dialog.querySelectorAll('m-button[slot="actions"]').forEach((child) => child.addEventListener('click', () => dialog.close()));`);
    expect(html).toContain('<m-dialog size="small" close-button headline="Save your changes?">\n  <p>Keep your changes before leaving this view.</p>');
    const react = code('dialog', 'react');
    expect(react).toContain('const [open, setOpen] = useState(false);');
    expect(react).toContain('<Dialog open={open} onClose={() => setOpen(false)} size="small" closeButton headline="Save your changes?">');
    expect(react).toContain('<Button slot="actions" variant="text" onClick={() => setOpen(false)}>Cancel</Button>');
    // Vue and Svelte fill the declared actions slot with their own syntax
    const vue = code('dialog', 'vue');
    expect(vue).toContain('<MDialog :open="open" @close="open = false"');
    expect(vue).toContain('    <template #actions>\n      <MButton variant="text" @click="open = false">Cancel</MButton>');
    expect(vue).not.toContain('slot="actions"');
    const svelte = code('dialog', 'svelte');
    expect(svelte).toContain('<Dialog open={open} onclose={() => (open = false)}');
    expect(svelte).toContain('  {#snippet actions()}\n    <Button variant="text" onclick={() => (open = false)}>Cancel</Button>');
    expect(svelte).not.toContain('slot:');
    // Its size, dividers, alignment and dismissal are attributes; the factory's defaults are left out.
    const options = code('dialog', 'html', { size: 'medium', divider: true, footerAlignment: 'center', closeOnOverlayClick: false, closeOnEscape: false, subtitle: 'Draft' });
    expect(options).toContain('<m-dialog subtitle="Draft" close-button divider footer-alignment="center" headline="Save your changes?" no-close-on-scrim-click no-close-on-escape>');
    expect(options).not.toContain('Not yet exposed');
  });
  test('a menu is anchored to its trigger, with its submenu nested and a gap', () => {
    const html = code('menu', 'html', { submenu: true, variant: 'gap' });
    expect(html).toContain('<m-button id="menu-trigger" variant="tonal">Open menu</m-button>');
    expect(html).toContain('anchor="menu-trigger"');
    expect(html).toContain('<m-menu-item value="share">\n    Share\n    <m-menu-item value="link">Copy link</m-menu-item>');
    expect(html).toContain('<m-menu-item gap></m-menu-item>');
    expect(html).not.toContain('Not yet exposed');
    expect(code('menu', 'html', { variant: 'vibrant', closeOnSelect: false })).toContain('<m-menu position="bottom-start" variant="vertical" color="vibrant" no-close-on-select anchor="menu-trigger">');
    // The anchor opens it: the state follows the element both ways.
    expect(code('menu', 'react')).toContain('<Menu open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)}');
  });
  test('the modal drawer and a tooltip target are generated, not noted', () => {
    const drawer = code('navigation-drawer', 'html', { variant: 'modal' });
    expect(drawer).toContain(' modal>');
    expect(drawer).not.toContain('Not yet exposed');
    expect(code('tooltip', 'html')).toContain('<m-icon-button id="tooltip-target" aria-label="Favorite" variant="tonal"></m-icon-button>');
    expect(code('tooltip', 'html')).toContain('for="tooltip-target"');
  });
  test('the modal rail opens from its trigger, and its expanded state follows collapse', () => {
    const html = code('navigation-rail', 'html', { layout: 'modal' });
    expect(html).toContain('<m-button id="navigation-rail-trigger" variant="tonal">Open navigation</m-button>');
    expect(html).toContain("document.querySelector('#navigation-rail-trigger').addEventListener('click', () => navigationRail.expand());");
    expect(code('navigation-rail', 'react', { layout: 'modal' })).toContain('expanded={expanded} onCollapse={() => setExpanded(false)} layout="modal"');
    expect(code('navigation-rail', 'vue', { layout: 'modal', expanded: true })).toContain('const expanded = ref(true);');
    // A standard rail with its menu button expands itself: no trigger.
    expect(code('navigation-rail', 'html', { expanded: true })).not.toContain('navigation-rail-trigger');
  });
  test('a collapsed clock rail writes the icon-only header, and an expanded one writes Add timer', () => {
    const vanilla = (input: Record<string, unknown>) => componentCode('navigation-rail', normalizeComponentState('navigation-rail', { ...initialComponentState('navigation-rail'), ...input }));
    const expanded = [
      vanilla({ destinations: 'expanded-clock', expanded: true }),
      code('navigation-rail', 'html', { destinations: 'expanded-clock', expanded: true }),
      code('navigation-rail', 'react', { destinations: 'expanded-clock', expanded: true }),
    ];
    for (const source of expanded) {
      expect(source).toContain('Add timer');
      expect(source).toMatch(/createExtendedFab|<m-extended-fab |<ExtendedFab /);
    }
    const collapsedVanilla = vanilla({ destinations: 'expanded-clock', expanded: false });
    expect(collapsedVanilla).toContain('createFab(');
    expect(collapsedVanilla).not.toContain('createExtendedFab');
    expect(collapsedVanilla).toContain('ariaLabel: "Add timer"');
    expect(collapsedVanilla).not.toContain('text:');
    const collapsedHtml = code('navigation-rail', 'html', { destinations: 'expanded-clock', expanded: false });
    expect(collapsedHtml).toContain('<m-fab ');
    expect(collapsedHtml).toContain('slot="header"');
    expect(collapsedHtml).toContain('aria-label="Add timer"');
    expect(collapsedHtml).not.toContain('m-extended-fab');
    expect(collapsedHtml).not.toContain('>Add timer<');
    const collapsedReact = code('navigation-rail', 'react', { destinations: 'expanded-clock', expanded: false });
    expect(collapsedReact).toContain('<Fab ');
    expect(collapsedReact).toContain('slot="header"');
    expect(collapsedReact).toContain('ariaLabel="Add timer"');
    expect(collapsedReact).not.toContain('ExtendedFab');
    expect(collapsedReact).not.toContain('>Add timer<');
    for (const expandedState of [true, false]) {
      const source = vanilla({ destinations: 'timer', expanded: expandedState });
      expect(source).toContain('createFab(');
      expect(source).not.toContain('createExtendedFab');
      expect(source).not.toContain('text:');
      const html = code('navigation-rail', 'html', { destinations: 'timer', expanded: expandedState });
      expect(html).toContain('<m-fab ');
      expect(html).toContain('aria-label="Add timer"');
      expect(html).not.toContain('m-extended-fab');
      expect(html).not.toContain('>Add timer<');
    }
  });
  test('the bottom sheet binds its expanded state instead of calling expand()', () => {
    const react = code('bottom-sheet', 'react', { initialState: 'expanded' });
    expect(react).toContain('const [expanded, setExpanded] = useState(true);');
    expect(react).toContain('expanded={expanded} onExpand={() => setExpanded(true)} onCollapse={() => setExpanded(false)} peekHeight={120}');
    expect(react).not.toContain('Once mounted');
    // Its trigger opens it expanded, as the HTML's expand() does.
    expect(react).toContain('onClick={() => { setOpen(true); setExpanded(true); }}>Open bottom sheet</Button>');
    expect(code('bottom-sheet', 'vue')).toContain('@click="open = true; expanded = true">Open bottom sheet</MButton>');
    expect(code('bottom-sheet', 'svelte')).toContain('onclick={() => { open = true; expanded = true; }}>Open bottom sheet</Button>');
    expect(code('bottom-sheet', 'solid')).toContain('onClick={() => { setOpen(true); setExpanded(true); }}>Open bottom sheet</Button>');
    expect(code('bottom-sheet', 'html', { initialState: 'expanded', closeOnEscape: false })).toContain('<m-bottom-sheet open expanded peek-height="120" modal headline="Plan your visit" no-close-on-escape>');
  });
  test('pickers and search: values, their opener, and suggestions', () => {
    expect(code('datepicker', 'html', { range: true })).toContain('<m-datepicker value="2026-09-21/2026-09-25" variant="docked" selection-mode="range"');
    expect(code('datepicker', 'vue')).toContain('<MDatepicker v-model="value"');
    const time = code('timepicker', 'html');
    expect(time).toContain('<m-button id="timepicker-trigger" variant="tonal">Choose time · 09:30</m-button>');
    expect(time).toContain("document.querySelector('#timepicker-trigger').addEventListener('click', () => timepicker.show());");
    expect(time).toContain(`document.querySelector('#timepicker-trigger').textContent = "Choose time · " + event.detail.value;`);
    expect(code('timepicker', 'solid')).toContain('onClick={() => setOpen(true)}>Choose time · {value()}</Button>');
    expect(code('timepicker', 'html', { minuteStep: '15' })).toContain('step="900"');
    // Seconds are their own attribute (#263), with any minute step.
    const seconds = code('timepicker', 'html', { showSeconds: true, minuteStep: '5' });
    expect(seconds).toContain('show-seconds');
    expect(seconds).toContain('step="300"');
    expect(seconds).not.toContain('Not yet exposed');
    const search = code('search', 'react', { initialState: 'view' });
    expect(search).toContain('<Search value={value} onInput={(event) => setValue(event.detail.value)} name="query" placeholder="Search places" variant="contained" viewMode="docked" open>');
    expect(search).toContain('<SearchSuggestion>Paris</SearchSuggestion>');
  });
  test('values that need quoting stay valid code', () => {
    expect(code('switch', 'html')).toContain("const switchElement = document.querySelector('m-switch');");
    expect(code('text-field', 'react', { label: 'Say "hi" {now}' })).toContain('label={"Say \\"hi\\" {now}"}');
    expect(code('button', 'svelte', { text: 'a {b}' })).toContain('>a &#123;b&#125;</Button>');
  });
});

import { documentMeta, docSlugs as allDocSlugs } from '../src/server/content';
describe('documentation front matter', () => {
  test('every page says when it was created and updated, and its status', () => {
    for (const slug of allDocSlugs) {
      const meta = documentMeta(slug);
      expect([slug, /^\d{4}-\d{2}-\d{2}$/.test(meta.created ?? '')]).toEqual([slug, true]);
      expect([slug, /^\d{4}-\d{2}-\d{2}$/.test(meta.updated ?? '') && meta.updated! >= meta.created!]).toEqual([slug, true]);
      expect([slug, ['draft', 'review', 'published'].includes(meta.status ?? '')]).toEqual([slug, true]);
    }
  });
  test('the badge and the date sit under the title', async () => {
    // A component's tab header carries the title; the document starts with its meta line.
    const html = await (await handleRequest(new Request('http://localhost/components/button/develop/'))).text();
    expect(html).toMatch(/<article class="md">\s*(?:<div class="framework-chips-row[\s\S]*?<\/div>\s*)?<div class="meta"><span class="meta__item">Material Design 3 Expressive<\/span><span class="meta__badge meta__badge--published">Published<\/span><span class="meta__item">Updated <time datetime="\d{4}-\d{2}-\d{2}">/);
  });
});

// Two copies of material on a page load twice, and the second finds its elements "already defined by another script".
test('the page scripts share one copy of material', () => {
  const dist = resolve(import.meta.dir, '../dist');
  const manifest = JSON.parse(readFileSync(resolve(dist, 'asset-manifest.json'), 'utf8')) as Record<string, string>;
  const queue = Object.values(manifest).filter(url => /^\/dist\/[^/]+\.js$/.test(url)).map(url => url.slice('/dist/'.length));
  const files = new Set<string>();
  const copies: string[] = [];
  while (queue.length) {
    const name = queue.pop()!;
    if (files.has(name)) continue;
    files.add(name);
    const code = readFileSync(resolve(dist, name), 'utf8');
    if (code.includes('is already defined by another script')) copies.push(name);
    queue.push(...[...code.matchAll(/(?:from|import)\s*\(?"\.\/([^"]+\.js)"/g)].map(match => match[1]!));
  }
  expect(files.size).toBeGreaterThan(50);
  expect(copies).toHaveLength(1);
});

test('scripts and stylesheets are the hashed files from the manifest', async () => {
  const manifest = JSON.parse(readFileSync(resolve(import.meta.dir, '../dist/asset-manifest.json'), 'utf8')) as Record<string, string>;
  const page = await (await get('/components/button/playground/')).text();
  const assets = [...page.matchAll(/(?:src|href)="(\/(?:dist|styles)\/[^"]+\.(?:js|css)[^"]*)"/g)].map(match => match[1]!);
  // One sheet for the page, plus the scripts it loads. Both names carry the content hash.
  // The Button playground pilot swaps the page's sheet for the material-panel bundle —
  // the page styles with Roboto and the panel's own rules appended, still one request.
  // The panel's elements link material's stylesheets from their shadow roots
  // (link mode), from a folder named for its content; the page's own sheet is
  // still the one bundle.
  const elementSheets = (href: string) => ELEMENT_CSS.test(href);
  // Without scripts the default theme's sheet is linked from a noscript (base.eta): it is not one of the page's sheets.
  const noscript = [...page.matchAll(/<noscript><link rel="stylesheet" href="([^"]+)"/g)].map(match => match[1]!);
  expect(noscript).toEqual([manifest['/dist/material/themes/baseline.css']]);
  const sheets = [...page.replace(/<noscript>[\s\S]*?<\/noscript>/g, '').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(match => match[1]!);
  expect(sheets.filter(href => !elementSheets(href))).toEqual([manifest['/dist/css/material-panel.css']]);
  expect(sheets.filter(elementSheets).length).toBeGreaterThan(0);
  expect(assets).toContain(manifest['/dist/site.js']);
  expect(assets).toContain(manifest['/dist/playground.js']);
  expect(assets).toContain(manifest['/dist/playground-material.js']);
  for (const asset of assets.filter(asset => !elementSheets(asset))) expect(Object.values(manifest)).toContain(asset);
  const home = await (await get('/')).text();
  // The header's Themes button links material's element sheets from its shadow root
  // (every page); the page's own sheet is still the one bundle.
  const homeSheets = [...home.replace(/<noscript>[\s\S]*?<\/noscript>/g, '').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(match => match[1]!);
  expect(homeSheets.filter(href => !elementSheets(href))).toEqual([manifest['/dist/css/home.css']]);
  expect(homeSheets.filter(elementSheets).length).toBeGreaterThan(0);
  expect(home).toContain('aria-label="Search (⌘K)"');
  expect(home).toContain('aria-keyshortcuts="Meta+K Control+K"');
  // Whatever CSS the server sends is minified, including a file a page no longer links.
  const served = await (await get('/styles/site.css')).text();
  expect(served).not.toContain('/*');
  expect(served).toContain('font-family:inherit');
  const preview = await (await get('/preview/button/')).text();
  // Lazy chunks import their entry by its plain name: the import map sends it to the
  // hashed file the page loaded, so the entry runs once.
  const map = JSON.parse(/<script type="importmap">(.*?)<\/script>/.exec(preview)![1]!) as { imports: Record<string, string> };
  expect(map.imports['/dist/preview.js']).toBe(manifest['/dist/preview.js']);
  expect(preview.indexOf('type="importmap"')).toBeLessThan(preview.indexOf('type="module"'));
});

// A component can start to use another one in a material release: its style module says so.
test('a playground frame links every stylesheet material brings with the component, before it', async () => {
  const wrong: string[] = [];
  for (const slug of componentSlugs) {
    const html = await (await get(`/preview/${slug}/`)).text();
    const linked = [...html.matchAll(/href="\/dist\/material\/styles\/([a-z-]+)\.[a-f0-9]*\.?css/g)].map(match => match[1]!);
    for (const [index, name] of linked.entries()) {
      const module = resolve(import.meta.dir, `../dist/material/styles/${name}.js`);
      if (!existsSync(module)) continue;
      for (const [, needs] of readFileSync(module, 'utf8').matchAll(/import "\.\/([a-z-]+)\.js"/g)) {
        const at = linked.indexOf(needs!);
        if (at < 0 || at > index) wrong.push(`${slug}: ${name} needs ${needs}`);
      }
    }
    if (new Set(linked).size !== linked.length) wrong.push(`${slug}: a sheet linked twice`);
  }
  expect(wrong).toEqual([]);
});

describe('drawer files scenario', () => {
  test('Files selects Photos with 999+, and every row has its icon', () => {
    const scenario = components['navigation-drawer'].scenarios.find(item => item.id === 'files');
    if (!scenario) throw new Error('missing drawer scenario files');
    const state = normalizeComponentState('navigation-drawer', { ...initialComponentState('navigation-drawer'), ...scenario.options });
    const config = components['navigation-drawer'].config(state);
    expect(config.headline).toBe('Files');
    expect(state.active).toBe('photos');
    const items = config.items ?? [];
    const row = (id: string) => items.find(item => item.id === id);
    expect(items.flatMap(item => item.label ? [item.label] : [])).toEqual(['Photos', 'Fonts', 'Documents', 'Delete']);
    expect(row('photos')?.badge).toBe('999+');
    expect(row('photos')?.active).toBe(true);
    expect(row('photos')?.icon).toBe(symbols.image);
    expect(row('fonts')?.icon).toBe(symbols.fontDownload);
    expect(row('documents')?.icon).toBe(symbols.article);
    expect(row('delete')?.icon).toBe(symbols.delete);
    expect(row('delete')?.active).toBe(false);
  });
});

describe('snackbar scenarios', () => {
  const rows = [
    ['email-archived-undo', 'Email archived', 'Undo'],
    ['saved-to-album', 'Saved in “Vacation” album', undefined],
    ['all-changes-saved', 'All changes saved', undefined],
    ['photo-added', 'Photo added to “Natural Light” album', 'Undo'],
  ] as const;
  test('each bar carries the figure’s words, open, with no close icon', () => {
    for (const [id, message, action] of rows) {
      const scenario = components.snackbar.scenarios.find(item => item.id === id);
      if (!scenario) throw new Error(`missing snackbar scenario ${id}`);
      const state = normalizeComponentState('snackbar', { ...initialComponentState('snackbar'), ...scenario.options });
      const config = components.snackbar.config(state);
      expect(config.message).toBe(message);
      expect(config.dismissible).toBe(false);
      expect(config.action).toBe(action);
      expect(state.visible).toBe(true);
      expect(elementConfig('snackbar', state).open).toBe(true);
      const vanilla = componentCode('snackbar', state);
      expect(vanilla).toContain('snackbar.show()');
      expect(vanilla).toContain(message);
      const html = frameworkCode('html', elementMeta('snackbar')!, elementConfig('snackbar', state), { theme: 'baseline', mode: 'light' });
      expect(html).toContain(message);
      expect(html).toContain('snackbar.show()');
      expect(html).not.toContain('dismissible');
    }
  });
});

describe('tooltip target', () => {
  const html = (input: Record<string, unknown> = {}) => {
    const state = normalizeComponentState('tooltip', { ...initialComponentState('tooltip'), ...input });
    return frameworkCode('html', elementMeta('tooltip')!, elementConfig('tooltip', state), { theme: 'baseline', mode: 'light' });
  };
  test('the default stays the heart icon button in the tabs', () => {
    expect(html()).toContain('<m-icon-button id="tooltip-target" aria-label="Favorite" variant="tonal"></m-icon-button>');
    expect(html()).not.toContain('<m-fab');
    const vanilla = componentCode('tooltip', initialComponentState('tooltip'));
    expect(vanilla).toContain('createIconButton');
    expect(vanilla).not.toContain('createFab');
    expect(vanilla).not.toContain("material/styles/fab");
  });
  test('upload is the library FAB with the add icon, and the tooltip points at it', () => {
    const state = normalizeComponentState('tooltip', { ...initialComponentState('tooltip'), target: 'upload' });
    expect(html({ target: 'upload' })).toContain('<m-fab id="tooltip-target" aria-label="Upload"></m-fab>');
    expect(html({ target: 'upload' })).toContain('for="tooltip-target"');
    const vanilla = componentCode('tooltip', state);
    expect(vanilla).toContain('createFab');
    expect(vanilla).toContain("import 'material/styles/fab'");
    expect(vanilla).toContain('target: target.element');
  });
  test('Upload and Present now are plain, above the control, and closed until hover or focus', () => {
    for (const [id, text, tag] of [
      ['upload', 'Upload', '<m-fab id="tooltip-target" aria-label="Upload"></m-fab>'],
      ['present-now', 'Present now', '<m-icon-button id="tooltip-target" aria-label="Present now" variant="standard"></m-icon-button>'],
    ] as const) {
      const scenario = components.tooltip.scenarios.find(item => item.id === id);
      if (!scenario) throw new Error(`missing tooltip scenario ${id}`);
      expect(scenario.description).toBe(id === 'upload'
        ? 'The name of an add button, shown in a plain tooltip when someone hovers or focuses it.'
        : 'The name of a present button, shown in a plain tooltip when someone hovers or focuses it.');
      const state = normalizeComponentState('tooltip', { ...initialComponentState('tooltip'), ...scenario.options });
      const config = components.tooltip.config(state);
      expect(config.text).toBe(text);
      expect(config.variant).toBe('plain');
      expect(config.position).toBe('top');
      expect(config.visible).toBe(false);
      const html = frameworkCode('html', elementMeta('tooltip')!, elementConfig('tooltip', state), { theme: 'baseline', mode: 'light' });
      expect(html).toContain(tag);
      expect(html).toContain('for="tooltip-target"');
      expect(html).not.toContain('tooltip.show()');
      const react = frameworkCode('react', elementMeta('tooltip')!, elementConfig('tooltip', state), { theme: 'baseline', mode: 'light' });
      expect(react).not.toContain('Once mounted, call tooltip.show()');
      expect(react).not.toContain('Not yet exposed');
    }
  });
});

test('a content-hashed chunk is cached for a year, and a stable name is not', async () => {
  const dir = resolve(import.meta.dir, '../dist');
  mkdirSync(dir, { recursive: true });
  const chunk = resolve(dir, 'chunk-abc123.js');
  const plain = resolve(dir, 'plain.js');
  writeFileSync(chunk, 'export {}\n');
  writeFileSync(plain, 'export {}\n');
  try {
    expect((await get('/dist/chunk-abc123.js')).headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
    expect((await get('/dist/plain.js')).headers.get('Cache-Control')).toBe('public, max-age=60, stale-while-revalidate=600');
  } finally {
    unlinkSync(chunk);
    unlinkSync(plain);
  }
});

describe('sheet filters are Material controls', () => {
  const scenario = (slug: 'bottom-sheet' | 'side-sheet', id: string) => {
    const found = components[slug].scenarios.find(item => item.id === id);
    if (!found) throw new Error(`missing ${slug} scenario ${id}`);
    return normalizeComponentState(slug, { ...initialComponentState(slug), ...found.options });
  };
  const tabs = (slug: 'bottom-sheet' | 'side-sheet', id: string) => {
    const state = scenario(slug, id);
    return [
      componentCode(slug, state),
      ...(['html', 'react', 'vue', 'svelte', 'solid'] as const).map(framework =>
        frameworkCode(framework, elementMeta(slug)!, elementConfig(slug, state), { theme: 'baseline', mode: 'light' })),
    ];
  };
  test('file filters and search filters are checkboxes, and density is a radio group', () => {
    const files = String(components['bottom-sheet'].config(scenario('bottom-sheet', 'file-filters')).content);
    expect(files).toContain('<m-checkbox label="Work files" checked="true">');
    expect(files).toContain('<m-checkbox label="Personal">');
    expect(files).not.toContain('<input');
    const search = String(components['side-sheet'].config(scenario('side-sheet', 'search-filters')).content);
    expect(search).toContain('<m-checkbox label="Projects" checked="true">');
    expect(search).not.toContain('<input');
    const density = String(components['side-sheet'].config(scenario('side-sheet', 'appearance-settings')).content);
    expect(density).toContain('<m-radios value="Compact" aria-label="Density">');
    expect(density).toContain('<m-radio label="Compact" value="Compact">');
    expect(density).not.toContain('<input');
    expect(density).not.toContain('type="radio"');
  });
  test('every tab defines the elements it mounts, and a default sheet does not', () => {
    for (const source of tabs('bottom-sheet', 'file-filters')) {
      expect(source).toContain('<m-checkbox');
      expect(source).not.toContain('<input');
      expect(source.includes('defineAll()') || source.includes('defineCheckbox()')).toBe(true);
    }
    for (const source of tabs('side-sheet', 'appearance-settings')) {
      expect(source).toContain('<m-radios');
      expect(source).toContain('<m-radio');
      expect(source).not.toContain('type="radio"');
      expect(source.includes('defineAll()') || source.includes('defineRadios()')).toBe(true);
    }
    const plain = componentCode('bottom-sheet', initialComponentState('bottom-sheet'));
    expect(plain).not.toContain('defineCheckbox');
    expect(plain).not.toContain('<m-checkbox');
    const details = componentCode('side-sheet', initialComponentState('side-sheet'));
    expect(details).not.toContain('defineRadios');
    expect(details).not.toContain('<m-radio');
  });
});

test('hidden sections are served for review but never linked or indexed', async () => {
  const { addonsPublic } = await import('../src/shared/visibility');
  const get = async (path: string) => (await handleRequest(new Request(`http://localhost${path}`))).text();
  const components = await get('/components/button/');
  const rail = [...components.matchAll(/class="site-nav-link__label"[^>]*>([^<]*)</g)].map(match => match[1]);
  // The owner, 2026-12-22: Home, Get started, Core, Styles, Components, Add-ons, Blog; Develop is no longer in the rail.
  // The page names its destinations twice: in the header, then with Home in the navigation dialog.
  expect(rail.slice(rail.indexOf('Home')).filter(label => label !== 'Specs')).toEqual(['Home', 'Get started', 'Core', 'Styles', 'Components', ...addonsPublic ? ['Add-ons'] : [], 'Blog']);
  expect(rail).not.toContain('Develop');
  expect(rail).not.toContain('Documentation');
  expect(rail.includes('Add-ons')).toBe(addonsPublic);
  expect(rail).not.toContain('Showcase');
  for (const [hidden, path] of [[!addonsPublic, '/addons/avatar/']] as const) {
    const html = await get(path);
    expect(html.includes('<meta name="robots" content="noindex" />')).toBe(hidden);
  }
  expect(components).not.toContain('content="noindex"');
});

test('the add-ons overview lists only the add-ons the site starts with', async () => {
  // The owner, 2026-12-20: Virtual list, Accordion, Avatar, Stepper, Color picker and Form; the others are served, unlisted.
  const { isListedAddon, isUnlistedAddonPath } = await import('../src/shared/visibility');
  const { addonSlugs } = await import('../src/shared/addons');
  const get = async (path: string) => (await handleRequest(new Request(`http://localhost${path}`))).text();
  const listed = addonSlugs.filter(isListedAddon);
  const unlisted = addonSlugs.filter(slug => !isListedAddon(slug));
  expect(listed).toEqual(expect.arrayContaining(['avatar', 'colorpicker', 'form', 'stepper']));
  expect(unlisted.sort()).toEqual(['skeleton']);
  const overview = await get('/addons/');
  const stepper = await get('/addons/stepper/');
  for (const slug of listed) expect(overview).toContain(`href="/addons/${slug}/"`);
  for (const slug of unlisted) {
    for (const html of [overview, stepper]) expect(html).not.toContain(`href="/addons/${slug}/`);
    expect(isUnlistedAddonPath(`/addons/${slug}/develop/`)).toBe(true);
    const page = await handleRequest(new Request(`http://localhost/addons/${slug}/`));
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('<meta name="robots" content="noindex" />');
  }
  expect(isUnlistedAddonPath('/addons/')).toBe(false);
});

test('a retired add-on answers 301 to the Add-ons overview', async () => {
  // Autocomplete left material-addons on 2026-11-27, Expansion panel on 2026-12-20; their published addresses keep answering.
  for (const path of ['/addons/autocomplete/', '/addons/autocomplete/develop/', '/docs/addons/autocomplete/', '/addons/expansion-panel/', '/addons/expansion-panel/accessibility/', '/docs/addons/expansion-panel/']) {
    const response = await handleRequest(new Request(`http://localhost${path}`));
    expect(response.status, path).toBe(301);
    expect(response.headers.get('Location'), path).toBe('/addons/');
  }
});

test('documents do not link into hidden sections', async () => {
  for (const path of ['/docs/components/button/', '/get-started/installation/']) {
    const html = await (await handleRequest(new Request(`http://localhost${path}`))).text();
    expect(/href="\/showcase\//.test(html)).toBe(false);
  }
});
