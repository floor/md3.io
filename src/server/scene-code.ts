// A scene's whole code (the owner, 2026-12-26: "the real code of the whole scene"): where a playground shows its component
// in an app or a card, its code is that app: the markup the figure renders from, the rules of our stylesheets that style
// it, and what it does (data/scenes), in every framework. Our `property-` prefix and the hooks nothing of the
// code uses are left out; so is what only the page needs (the server's shadow roots, the stage around it).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { authoredHtml, parse, registration, startsOf, unescape, VOID, type Element, type Node, type ScenePage } from './authored-html';
import { treeCodes } from './tree-code';
import { factoryCode } from './factory-code';
import { importsOf, withoutImports } from './from-data';
import { symbolFile, symbols } from '../shared/icons';
import { detailsOf, hoursOf, PLACES, ratingOf } from '../shared/town-places';

const ROOT = resolve(import.meta.dir, '../..');
const SHEETS = ['component-pages', 'catalog', 'scaffold-screens'];
const isElement = (node: Node): node is Element => typeof node !== 'string';
const attr = (element: Element, name: string) => element.attrs.find(([key]) => key === name)?.[1] ?? null;
const all = (nodes: readonly Node[]): Element[] => nodes.filter(isElement).flatMap(element => [element, ...all(element.children)]);
const write = (node: Node): string => typeof node === 'string' ? node
  : `<${node.tag}${node.attrs.map(([name, value]) => value === null ? ` ${name}` : ` ${name}="${value}"`).join('')}>${VOID.has(node.tag) ? '' : `${node.children.map(write).join('')}</${node.tag}>`}`;

// ---- The rules ----

interface Rule { head: string; body: string; rules?: Rule[] }
/** A stylesheet's rules, at-rules with theirs. */
function rulesOf(css: string): Rule[] {
  const rules: Rule[] = [];
  let at = 0;
  while (at < css.length) {
    const open = css.indexOf('{', at);
    if (open < 0) break;
    let depth = 1, end = open + 1;
    while (depth && end < css.length) { if (css[end] === '{') depth++; else if (css[end] === '}') depth--; end++; }
    const head = css.slice(at, open).split(';').at(-1)!.trim(), body = css.slice(open + 1, end - 1).trim();
    rules.push(/^@(media|container|supports|starting-style)/.test(head) ? { head, body: '', rules: rulesOf(body) } : { head, body });
    at = end;
  }
  return rules;
}
let sheets: Rule[] | undefined;
const siteRules = () => sheets ??= SHEETS.flatMap(name => rulesOf(readFileSync(resolve(ROOT, `styles/${name}.css`), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')));

/** A selector list's parts, at its own commas. */
function parts(list: string): string[] {
  const found: string[] = [];
  let depth = 0, from = 0;
  for (let at = 0; at < list.length; at++) {
    if (list[at] === '(') depth++; else if (list[at] === ')') depth--;
    else if (list[at] === ',' && !depth) { found.push(list.slice(from, at)); from = at + 1; }
  }
  return [...found, list.slice(from)].map(part => part.trim());
}

/** What a scene has that a selector can name: its classes, its tags, its attributes, and what its script writes. */
interface Named { classes: Set<string>; tags: Set<string>; attributes: Set<string> }
/** What a reader's or an element's own state adds. */
const STATES = ['hidden', 'dir', 'open', 'selected', 'checked', 'aria-pressed', 'aria-expanded'];
const TAG = /(?:^|[\s>+~(,])([a-z][\w-]*)/g;
/** The selector as the scene can match it, or null when it names something the scene has not. */
function matching(selector: string, named: Named, whole = true): string | null {
  // Our mark on a figure whose script runs: in the code it always does.
  let kept = selector.replace(/\.is-live\s+/g, '');
  // Alternatives the scene has not are left out.
  for (const [found, name, list] of [...kept.matchAll(/:(is|where)\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)]) {
    const live = parts(list!).map(part => matching(part.replace(/^>\s*/, ''), named, false)).filter((part): part is string => part !== null);
    if (!live.length) return null;
    // A single one stands by itself, a tag only where one may.
    const alone = /^[.:[]/.test(live[0]!) || new RegExp(`(^|[\\s>+~])$`).test(kept.slice(0, kept.indexOf(found)));
    kept = kept.replace(found, live.length > 1 ? `:${name}(${live.join(', ')})` : alone ? live[0]! : `:is(${live[0]!})`);
  }
  const plain = kept.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '');
  for (const [, name] of plain.matchAll(/\.([\w-]+)/g)) if (!named.classes.has(name!)) return null;
  for (const [, name] of plain.matchAll(/\[([\w-]+)/g)) if (!named.attributes.has(name!)) return null;
  for (const [, name] of plain.replace(/\[[^\]]*\]|::part\([^)]*\)|::?[\w-]+/g, '').matchAll(TAG)) if (!named.tags.has(name!)) return null;
  if (/^[>+~]/.test(kept) || (whole && !/property-|\.scaffold-/.test(selector))) return null;
  return kept;
}

/** Page-only declarations: a stage holds what is fixed in the scene, and the scene fills its screen. */
const declarations = (body: string, head: string) => body.split(/;(?![^(]*\))/).map(line => line.trim()).filter(Boolean)
  .filter(line => !/^(transform:\s*translateZ\(0\)$|--mtrl-search-scrim-color)/.test(line))
  .map(line => (/^\.property-app(-window|--[\w-]+)?$/.test(head) && /^height:\s*100%$/.test(line) ? 'height: 100dvh' : line).replace(/var\(--font-sans\)/g, 'sans-serif'));

function styleLines(rules: readonly Rule[], named: Named, pad = ''): string[] {
  return rules.flatMap(rule => {
    if (rule.rules) {
      // A block's own size is the page's concern; a container with a name is the scene's.
      if (/^@container\s*\(/.test(rule.head)) return [];
      const inner = styleLines(rule.rules, named, `${pad}  `);
      return inner.length ? [`${pad}${rule.head} {`, ...inner, `${pad}}`] : [];
    }
    if (rule.head.startsWith('@')) return [];
    const selectors = [...new Set(parts(rule.head).filter(part => !/\.md\b/.test(part)).map(part => matching(part, named)).filter(part => part !== null))];
    const body = selectors.length ? declarations(rule.body, rule.head) : [];
    // The scene's own first rule says what is hidden.
    if (!body.length || (body.length === 1 && /^display:\s*none$/.test(body[0]!) && selectors.every(selector => selector.endsWith('[hidden]')))) return [];
    return [`${pad}${selectors.join(`,\n${pad}`)} {`, ...body.map(line => `${pad}  ${line};`), `${pad}}`];
  });
}

// ---- The scene ----

export interface Scene {
  /** The figure's markup, as the server renders it. */
  markup: string;
  /** The component alone, as its generator writes it: its element's code, and its factory's. */
  html: string;
  vanilla: string;
  /** What an app bar follows, as its own code names it. */
  scrollTarget?: string;
  /** A component a script draws in the figure, as its element. */
  draw: (slug: string, config: Record<string, unknown>) => string;
}

/** The scene's own tree: no shadow root, no stylesheet of the server's. */
const authored = (nodes: readonly Node[]): Node[] => nodes.flatMap((node): Node[] => {
  if (typeof node === 'string') return node.trim() ? [node] : [];
  if (!node.tag || node.tag === 'link' || (node.tag === 'template' && attr(node, 'shadowrootmode'))) return [];
  // A stage's own scrim stands for material's, which the code has.
  if (/scrim(?!\w)/.test(node.attrs.find(([name]) => name === 'class')?.[1]?.replace(/\S*--scrim/g, '') ?? '')) return [];
  return [{ ...node, children: authored(node.children) }];
});

/** What a scene does, by the hook its markup has for it: the files of data/scenes, each a function on the scene's element. */
const SCRIPTS: readonly [hook: RegExp, file: string][] = [
  [/ data-wait-app="look"/, 'look-up'], [/ data-wait-app="tables"/, 'refresh-tables'], [/ data-wait-app="recipes"/, 'load-recipes'], [/ data-wait-app="albums"/, 'open-albums'],
  [/ data-wait-app="photos"/, 'upload-photos'], [/ data-wait-app="maps"/, 'download-maps'], [/ data-wait-app="article"/, 'load-article'], [/ data-wait-app="episodes"/, 'download-episodes'],
  [/ data-tracks=/, 'play-tracks'], [/ data-pane-app\b/, 'open-pane'], [/ data-inbox-app\b/, 'open-message'], [/ data-talk-app\b/, 'talk'], [/ data-music-app\b/, 'play-albums'], [/ data-way-app\b/, 'follow-way'], [/ data-tip-app="photos"/, 'group-photos'], [/ data-tip-app="(?!photos)/, 'name-buttons'], [/ data-next\b/, 'next-message'],
  [/ data-reply[ >](?![\s\S]* data-next\b)(?![\s\S]*tooltip)/, 'read-mail'], [/ data-note[ >]/, 'format-note'],
  [/ data-picker-days\b/, 'set-alarm'], [/ data-picker-nights\b/, 'choose-dates'], [/ data-event-app\b/, 'plan-event'], [/ data-select-app="booking"/, 'book-dinner'], [/ data-eats-app\b/, 'filter-places'], [/ data-switch-app\b/, 'switch-settings'], [/ data-parent\b/, 'check-all'], [/ data-bowl-app\b/, 'add-up'],
  [/ data-delivery-app\b/, 'choose-delivery'], [/ data-recipe-app\b/, 'scale-recipe'], [/ data-display-app\b/, 'tune-display'], [/ data-request-app\b/, 'answer-request'],
  [/ data-call-app\b/, 'join-call'], [/ data-shop-app\b/, 'fill-cart'], [/ data-walk-app\b/, 'walk-there'], [/ data-grow-app\b/, 'grow-card'], [/ data-compose-app\b/, 'compose-message'], [/ data-notes-app\b/, 'write-note'], [/ data-library-app\b/, 'add-to-library'], [/ data-travel-app\b/, 'find-places'], [/ data-select-app="print"/, 'preview-print'], [/ data-text-app="signup"/, 'create-account'], [/ data-text-app="checkout"/, 'place-order'],
  [/ data-places\b/, 'show-place'], [/ data-library=/, 'open-album'], [/ data-play="/, 'play-one'], [/ data-chat-app\b/, 'open-chat'], [/ data-news-app\b/, 'open-updates'],
  [/ data-fab-additions\b/, 'add-items'], [/<m-extended-fab[\s\S]* data-fab-|data-fab-[\s\S]*<m-extended-fab/, 'shrink-button'],
  [/ data-settings-app\b/, 'open-setting'], [/ data-tasks\b/, 'count-tasks'], [/ data-counted\b/, 'count-checked'], [/ data-edited\b/, 'edit-photo'], [/ data-opens-dialog\b/, 'open-dialog'], [/ data-delete-app\b/, 'delete-for-good'],
  [/ data-menu-app="photo"/, 'edit-in-menu'], [/ data-menu-app="songs"/, 'sort-songs'], [/ data-menu-app="chat"/, 'send-from-menu'], [/ data-menu-app="files"/, 'file-options'],
  [/ data-catalog-open=/, 'open-sheet'], [/ data-stays-filters\b/, 'filter-stays'], [/ data-photo-info\b/, 'caption-photo'], [/ data-mail-settings\b/, 'settle-mail'],
  [/ data-sheet-actions\b/, 'sheet-actions'], [/ data-sheet-people\b/, 'share-photo'], [/ data-map-filters\b/, 'pick-places'],
  [/ data-snack-app="photos"/, 'delete-photos'], [/ data-snack-app="inbox"/, 'archive-messages'], [/ data-snack-app="recipes"/, 'keep-recipes'], [/ data-snack-app="files"/, 'bin-files'], [/ data-snack-app="profile"/, 'save-profile'], [/ data-snack-app="maps"/, 'queue-maps'],
  [/ data-fields-app="home"/, 'heat-rooms'], [/ data-fields-app="alert"/, 'set-alert'], [/ data-fields-app="measurements"/, 'set-measurements'], [/ data-fields-app="camera"/, 'expose-photo'], [/ data-type-value\b/, 'type-value'], [/ data-scroll-toggle-pair\b/, 'toggle-typing'],
  [/ data-search-none\b/, 'search-recipes'], [/ data-search-adaptive\b/, 'fit-search'], [/ data-search-opened\b/, 'open-search'], [/ data-start-scroll\b/, 'start-scrolled'], [/ data-show-all\b/, 'show-all'],
];
const files = new Map<string, string>();
const sourceOf = (name: string) => files.get(name) ?? files.set(name, readFileSync(resolve(ROOT, `data/scenes/${name}.js`), 'utf8').trim()).get(name)!;
const fileOf = (name: string) => withoutImports(sourceOf(name)).replace(/^export /gm, '');
/** The map's restaurants, as its script has them. */
const placeList = () => `[\n${PLACES.map(place => `    ${JSON.stringify({ name: place.name, rating: ratingOf(place), hours: hoursOf(place), about: place.about, photos: place.photos.map(([id, alt]) => [`https://picsum.photos/id/${id}/320/240`, alt]), details: detailsOf(place).map(([headline, text]) => [headline, text]) })},`).join('\n')}\n  ]`;
/** A script's icons (`pauseIcon`), by the constant it names them with. */
const ICONS = new Map(Object.values(symbols).map(svg => [`${(symbolFile(svg) ?? '').replace(/[-_]([a-z0-9])/g, (_, c: string) => c.toUpperCase())}Icon`, svg]));

const indent = (text: string, pad: string) => text.replace(/^(?=.)/gm, pad);
const literal = (text: string) => text.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

/** Whether the figure shows more than the component's own code: another component, or words of its own. */
export function isScene(markup: string, html: string, partsOnly = false): boolean {
  // Rows the code makes from its data are not in its markup.
  const fromData = /^ *import \w+ from '\.\/[\w-]+\.json'/m.test(html);
  const shown = all(authored(parse(markup))).filter(({ tag }) => !(fromData && html.includes(`createElement('${tag}')`))), known = all(parse(html.split('<script')[0]!));
  const count = (elements: readonly Element[], tag: string) => elements.filter(element => element.tag === tag).length;
  // One a script draws is a scene when it has something around it.
  if (shown.some(element => element.tag.startsWith('md3-catalog-'))) return shown.some(element => element.tag.startsWith('m-'));
  if (shown.some(element => element.tag.startsWith('m-') && count(shown, element.tag) > count(known, element.tag))) return true;
  if (partsOnly) return false;
  const words = (elements: readonly Element[]) => elements.flatMap(element => element.children.filter((child): child is string => typeof child === 'string').map(text => text.trim()));
  const said = new Set(words(known));
  return words(shown).some(text => /\p{L}{2}/u.test(text) && !said.has(text));
}

export function sceneCodes({ markup, html, vanilla, scrollTarget, draw }: Scene): Record<string, string> {
  const ours = parse(html.split('<script')[0]!).filter(isElement);
  const drawn = (list: readonly Node[]): Node[] => list.map((node): Node => {
    if (typeof node === 'string') return node;
    const slug = /^md3-catalog-(.+)-figure$/.exec(node.tag)?.[1];
    if (!slug) return { ...node, children: drawn(node.children) };
    const { trigger: _, target: __, open: ___, ...config } = JSON.parse(unescape(attr(node, 'config')!)) as Record<string, unknown>;
    return parse(draw(slug, config)).find(isElement)!;
  });
  const nodes = drawn(authored(parse(markup)));
  const root = nodes.find(isElement)!;
  const elements = all(nodes);
  const set = (element: Element | undefined, name: string, value: string | null) => { if (element && !element.attrs.some(([key]) => key === name)) element.attrs.push([name, value]); };
  // What opens a menu or a tooltip has the name they look for.
  const opener = elements.find(element => element.attrs.some(([name]) => name === 'data-opens')), target = elements.find(element => element.attrs.some(([name]) => name === 'data-tip-target'));
  if (opener && !opener.attrs.some(([name]) => name === 'data-row')) { set(opener, 'id', 'menu-trigger'); set(elements.find(element => element.tag === 'm-menu'), 'anchor', 'menu-trigger'); }
  if (target) { set(target, 'id', 'tooltip-target'); set(elements.find(element => element.tag === 'm-tooltip'), 'for', 'tooltip-target'); }
  // A figure in a stage may stand for an option its component's code has (a modal sheet, one open): the code's own.
  const places = placesOf(ours, elements);
  // What its code's script sets, the scene has written.
  const byScript = (name: string) => new RegExp(`\\.${name.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())} = |setAttribute\\('${name}'`).test(html);
  const siteOnly = (name: string) => /^(class|style|id|slot|scroll-target|data-.*)$/.test(name);
  for (const [place, index] of places) {
    const own = ours[index]!;
    place.attrs = place.attrs.filter(([name, value]) => siteOnly(name) || (value ?? '').includes('&lt;svg') || own.attrs.some(([key]) => key === name) || byScript(name) || ['anchor', 'for'].includes(name));
    for (const [name, value] of own.attrs) if (!siteOnly(name)) set(place, name, value);
  }
  // A menu its script opens from each row has no opener to name.
  for (const menu of elements.filter(element => element.tag === 'm-menu')) if (!elements.some(element => attr(element, 'id') === attr(menu, 'anchor'))) menu.attrs = menu.attrs.filter(([name]) => name !== 'anchor');
  const names = SCRIPTS.filter(([hook]) => hook.test(markup)).map(([, file]) => file);
  const script = names.map(fileOf).join('\n\n').replace('$PLACES', () => places.size && names.includes('pick-places') ? placeList() : '[]');
  // The classes and the hooks the script writes or looks for.
  const literals = [...script.matchAll(/'([^'\n]*)'|`([^`]*)`/g)].map(match => match[1]
    // What a template computes is code: only the words quoted in it are the scene's.
    ?? match[2]!.replace(/\$\{([^}]*)\}/g, (_, code: string) => [...code.matchAll(/'([^']*)'/g)].map(word => word[1]).join(' ')));
  const written = new Set(literals.flatMap(text => [...text.matchAll(/(?:^|[\s.])([a-z][\w-]*)/g)].map(match => match[1]!)).filter(name => /^is-|__/.test(name) || literals.some(text => text.includes(`.${name}`))));
  const hooked = (name: string) => {
    const key = name.slice(5).replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
    return new RegExp(`${name}(?![\\w-])|dataset\\??\\.${key}\\b`).test(script) || (/dataset \}|\{ now/.test(script) && ['data-now', 'data-set'].includes(name));
  };
  const named: Named = {
    classes: new Set([...elements.flatMap(element => (attr(element, 'class') ?? '').split(/\s+/)).filter(Boolean), ...[...written].flatMap(name => [name, `property-${name}`])]), tags: new Set([...elements.map(element => element.tag), ...[...script.matchAll(/createElement\('([\w-]+)'\)/g)].map(([, tag]) => tag!)]),
    attributes: new Set([...STATES, ...elements.flatMap(element => element.attrs.map(([name]) => name)).filter(name => !name.startsWith('data-playground'))]),
  };
  const css = styleLines(siteRules(), named).join('\n').replace(/property-/g, '');
  // The hooks the script or a rule names stay, and the classes with a rule.
  const styled = new Set([...css.matchAll(/\.([a-z][\w-]*)/g)].map(match => match[1]!));
  for (const element of elements) {
    element.attrs = element.attrs.flatMap(([name, value]): [string, string | null][] => {
      if (name.startsWith('data-')) return hooked(name) || new RegExp(`\\[${name}(?![\\w-])`).test(css) ? [[name, value]] : [];
      if (name === 'class') {
        // The root keeps the name it is found by.
        const kept = value!.split(/\s+/).map(one => one.replace(/^property-/, '')).filter((one, index) => styled.has(one) || written.has(one) || (element === root && index === 0));
        return kept.length ? [[name, kept.join(' ')]] : [];
      }
      if ((name === 'id' || name === 'scroll-target') && scrollTarget && /^property-scroll/.test(value ?? '')) return [[name, scrollTarget]];
      return [[name, value]];
    });
  }
  const tree = nodes.map(write).join('');
  const icons = [...new Set([...script.matchAll(/\b(\w+Icon)\b/g)].map(match => match[1]!))].map(name => ICONS.get(name)).filter(svg => svg !== undefined);
  const data = importsOf(markup, names.map(sourceOf));
  const page: ScenePage = { data, css: `body { margin: 0; }\n${/ hidden[ >=]/.test(tree) || /\bhidden\b/.test(script) ? '[hidden] { display: none !important; }\n' : ''}${css}`, script, calls: startsOf(script), icons };
  return { ...treeCodes(tree, { page }), // Written out by hand around the factories, it is whole already.
    vanilla: vanilla.includes('createScaffold(') ? withStyles(vanilla) : factoryCode({ nodes, css: page.css, scripts: names, data: { $PLACES: placeList() }, imports: data, iconOf: name => ICONS.get(name) }) ?? sceneVanilla(nodes, tree, ours, places, vanilla, page), html: authoredHtml(tree, '', page) };
}

/** Where the scene has each of the component's own elements: by what they say and their options, else in order. */
function placesOf(ours: readonly Element[], inScene: readonly Element[]): Map<Element, number> {
  const places = new Map<Element, number>();
  const says = (element: Element) => attr(element, 'aria-label') ?? element.children.filter((child): child is string => typeof child === 'string').join('').trim();
  for (const [index, one] of ours.entries()) {
    const free = inScene.filter(element => element.tag === one.tag && !places.has(element));
    const named = free.filter(element => says(element) === says(one));
    // Of several that say the same, or nothing, the one written with the same options.
    const place = named.find(element => one.attrs.every(([name, value]) => attr(element, name) === value)) ?? named[0] ?? free[0];
    if (place) places.set(place, index);
  }
  return places;
}

/** The factories' own styles, which code written for one component leaves to its app. */
const withStyles = (code: string) => code.replace(/^import 'material\/styles\//m, "import 'material/styles';\n$&");

// What a factory calls the choice of one of its parts: tabs change, a bar, a rail or a drawer selects; a segmented button
// gives a list, of one here.
const choice = (code: string, name: string): [string, string, string?][] => {
  const made = new RegExp(`\\bconst ${name} = create(\\w+)\\(`).exec(code)?.[1] ?? '';
  return made === 'Tabs' ? [[name, 'change']] : made === 'SegmentedButton' ? [[name, 'change', '{ value: [value] }']] : /^(NavigationBar|NavigationRail|(Navigation)?Drawer)$/.test(made) ? [[name, 'select']] : [];
};

/** Vanilla: the scene from its markup, with the page's own component from its factory, put in its place. */
function sceneVanilla(nodes: readonly Node[], tree: string, ours: readonly Element[], places: ReadonlyMap<Element, number>, generated: string, { css, script, calls, icons: extra }: ScenePage): string {
  // The component's own elements, in the order its code adds them.
  const makes = [...generated.matchAll(/^document\.body\.append\((.*)\);$/gm)].flatMap(([, list]) => list!.split(', ')).map(name => name.replace(/\.element$/, ''));
  // Its script reaches it as an element, or its code adds it in a way of its own: the scene is elements only.
  const factories = makes.length === ours.length && places.size === ours.length && !ours.some(one => new RegExp(`\\b${one.tag}(-item)?(?![\\w-])`).test(script))
    // Nor one the script knows by a hook of its own.
    && ![...places.keys()].some(node => node.attrs.some(([name]) => name.startsWith('data-') && script.includes(`[${name}`))) && !/content: '/.test(generated);
  const placed = (list: readonly Node[]): Node[] => list.map(node => {
    if (typeof node === 'string') return node;
    const name = factories && places.has(node) ? makes[places.get(node)!] : undefined;
    if (!name) return { ...node, children: placed(node.children) };
    return { tag: 'slot', attrs: [['name', name], ...node.attrs.filter(([key]) => key === 'slot' || key === 'class' || key.startsWith('data-')), ...(node.tag === 'm-app-bar' ? [['style', '--mtrl-top-app-bar-position: relative'] as [string, string]] : [])], children: [] };
  });
  // A factory's element has a class where the rules name a tag.
  const inScene = all(nodes), made = factories ? [...new Set([...places.keys()].map(node => node.tag))] : [];
  const rules = made.reduce((text, tag) => {
    const name = tag === 'm-app-bar' ? '.mtrl-top-app-bar' : `.mtrl-${tag.slice(2)}`;
    const every = inScene.filter(node => node.tag === tag).every(node => places.has(node));
    return text.replace(new RegExp(`(^|[\\s>+~(,])${tag}(?![\\w-])(?=[^;{}]*[,{]\\s*$)`, 'gm'), (_, before: string) => `${before}${every ? name : `:is(${tag}, ${name})`}`);
  }, css);
  const scene = factories ? placed(nodes).map(write).join('') : tree;
  const { markup, imports, icons } = authoredParts(scene, extra);
  const [head = '', ...rest] = factories ? [generated.split(/\n(?=const )/)[0]!, generated.slice(generated.split(/\n(?=const )/)[0]!.length)] : [''];
  const own = (attr(nodes.find(isElement)!, 'class')?.split(' ')[0] ?? 'scene').replace(/[-_]+(\w)/g, (_, c: string) => c.toUpperCase());
  // A name of its own beside the component's.
  const name = new RegExp(`^const ${own}\\b`, 'm').test(rest.join('')) ? 'scene' : own;
  const making = rest.join('').replace(/^document\.body\.append\(.*\);\n?/gm, '').replace(/document\.getElementById\('([^']+)'\)/g, `${name}.querySelector('#$1')`).trim();
  const known = new Set(head.split('\n'));
  const iconImports = [...head.split('\n').filter(line => line.includes('?raw')), ...imports.split('\n').filter(line => line && !known.has(line))].join('\n');
  return `${head.split('\n').filter(line => line && !line.includes('?raw')).join('\n')}${head ? '\n' : ''}`
    + (factories ? registration(tree).imports.replace("'material/styles/base'", "'material/styles'") : registration(tree).imports)
    + (iconImports ? `\n${iconImports}\n` : '')
    + '\n// The scene is material elements: register them once.\n' + registration(tree).calls + '\n'
    + "const html = (markup) => {\n  const template = document.createElement('template');\n  template.innerHTML = markup.trim();\n  return template.content.firstElementChild;\n};\n\n"
    + `const ${name} = html(\`\n${indent(literal(markup), '  ')}\n\`);\n${icons.replaceAll('$ROOT', name)}`
    + (making ? `\n${making}\n` : '')
    + (factories && makes.length ? `\n// Each in its place.\nconst place = (name, element) => {\n  const spot = ${name}.querySelector(\`slot[name="\${name}"]\`);\n  for (const { name, value } of spot.attributes) {\n    if (name === 'class') element.classList.add(...value.split(' '));\n    else if (name !== 'name') element.setAttribute(name, value);\n  }\n  spot.replaceWith(element);\n};\n${makes.map(make => `place('${make}', ${make}.element);`).join('\n')}\n` : '')
    // The rules first: an open menu measures its place as it arrives.
    + (rules ? `\ndocument.head.append(html(\`\n  <style>\n${indent(literal(rules), '    ')}\n  </style>\n\`));\n` : '')
    + `\ndocument.body.append(${name});\n`
    // A factory's choice goes to its own listeners: the app's script hears it as it hears an element's change.
    + (factories && /app\.addEventListener\('change'/.test(script) ? `\n// The app hears a choice as it hears an element's change.\n${makes.flatMap(make => choice(generated, make)).map(([make, event, chosen = '{ value }']) => `${make}.on('${event}', (${chosen}) => ${make}.element.dispatchEvent(new CustomEvent('change', { detail: { value }, bubbles: true })));\n`).join('')}` : '')
    + (script ? `\n${script}\n\n${calls.map(call => `${call}(${name});\n`).join('')}` : '');
}

/** The markup without its icons, their imports, and the lines that set them on `$ROOT`. */
function authoredParts(tree: string, extra: readonly string[]): { markup: string; imports: string; icons: string } {
  const [markup = '', script = ''] = authoredHtml(tree, '', { css: '', script: '', calls: [], icons: extra }).split('\n\n<script type="module">\n');
  const lines = script.replace(/\n<\/script>\n?$/, '').split('\n').map(line => line.replace(/^ {2}/, ''));
  const imports = lines.filter(line => line.includes('?raw') || /^const \w+ = "/.test(line)).join('\n');
  const root = /^const (\w+) = document\.querySelector/m.exec(lines.join('\n'))?.[1];
  const icons = lines.filter(line => line.includes('.setAttribute(') || line.includes('.innerHTML = ')).map(line => root ? line.replace(new RegExp(`\\b${root}\\.querySelector`), '$$ROOT.querySelector') : line).join('\n');
  return { markup: markup.trimEnd(), imports, icons: icons && `${icons}\n` };
}
