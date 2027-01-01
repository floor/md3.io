// The property blocks' server markup, which createPlayground (./index.ts) takes over in the browser. The
// server passes what it alone can make: the value's figure, its code highlighted per framework, the frameworks'
// logos. Each icon button is a placeholder the browser makes material's icon button.

/** A corner of the block, in the reading direction. */
export type PlaygroundCorner = 'top-start' | 'top-end' | 'bottom-start' | 'bottom-end';
/** A button's settings: on or off, or where it sits (and, for the open button, its icon). */
type Placed = { at?: PlaygroundCorner };
/** A step of the open button's loop: the state it brings the component to (`closed`, `open`, or an attribute set
 *  on top of open, as `expanded`), with the icon and the label the button shows to bring it there. */
export interface PlaygroundStep { to: string; icon: string; label: string }

/**
 * The block's icon buttons, each in a corner; a corner holds several side by side. A section sets them for its
 * blocks, a value over its section's (the owner, 2026-11-28: each block fully configurable).
 */
export interface PlaygroundTools {
  /** Opens the value again (a component that closes): its icon, or its icon and corner (default top-start). With
   *  steps, it loops through the component's states instead (a bottom sheet: open, expanded, closed), always on. */
  open?: string | (Placed & { icon: string; steps?: PlaygroundStep[] });
  /** Shows the code in the value's place (on when the value has code; default top-end). */
  code?: boolean | Placed;
  /** The block's own light or dark mode (default on, bottom-start). */
  mode?: boolean | Placed;
  /** On and off buttons for the component's options (a carousel's `loop`): each sets its boolean attribute on the
   *  figure's element, and the code shown is the code with the options that are on (default top-start). */
  options?: readonly PlaygroundOption[];
  /** The controls: icon buttons opening menus for the figure's element (default top-start). */
  controls?: PlaygroundControls | (Placed & { ref: string });
}

/**
 * A control in a block's top-left corner (the owner, 2026-12-19): a button opening a dense menu of choices, each
 * setting attributes of the figure's element, the code shown following; or the seed's button, which sets a new seed.
 */
export interface PlaygroundControl {
  /** Its icon button's label, and its menu's. */
  label: string;
  /** Its icon button's icon: a key of the playground's icons (`palette`). */
  icon: string;
  kind: 'menu' | 'seed';
  /** The attribute it sets (`data-palette`, the seed's `data-seed`); a menu whose choices all `set` needs none. */
  attribute?: string;
  /** A menu's choices: the attribute's value (absent: none), or the attributes the choice sets (null removes one). */
  options?: readonly { label: string; value?: string; set?: Record<string, string | null> }[];
}

/** A block's controls, for the element in the figure that `target` selects. */
export interface PlaygroundControls extends Placed { target: string; items: readonly PlaygroundControl[] }
/** Controls many blocks share, written once in the page: `<script type="application/json" id="…">`. */
export const controlsScript = (id: string, controls: PlaygroundControls) =>
  `<script type="application/json" id="${escape(id)}">${JSON.stringify(controls).replace(/</g, '\\u003c')}</script>`;

/** An option's button: the element's attribute it sets, with the icon and label the button shows. */
export interface PlaygroundOption extends Placed { attribute: string; icon: string; label: string }

const DEFAULT_CORNERS: Record<'open' | 'code' | 'mode', PlaygroundCorner> = { open: 'top-start', code: 'top-end', mode: 'bottom-start' };
const cornerOf = (kind: 'open' | 'code' | 'mode', setting: unknown): PlaygroundCorner =>
  (typeof setting === 'object' && setting && 'at' in setting && (setting as Placed).at) || DEFAULT_CORNERS[kind];

import { firstFit, fitFigure } from './fit';

export interface PlaygroundValue {
  /** The value's id within its section (`small`), for the code view's id. */
  key: string;
  /** The value's name, lower case, for the open button's label (`small dialog`). */
  name: string;
  /** The figure: the live component and its number. */
  figure: string;
  /** Its code per framework, already highlighted: `<code>` markup. Vanilla first is the one shown at first. With
   *  option buttons, a code per set of options on (`options`: their attributes, sorted, space-separated). */
  codes?: readonly { framework: string; html: string; options?: string }[];
  /** Versioned JSON URL for lazy-loaded playground code blocks (Overview pages). */
  codeUrl?: string;
  /** Available framework ids when code is lazy-loaded via `codeUrl`. */
  codeFrameworks?: readonly string[];
  /** Fallback Develop tab URL shown if lazy loading fails. */
  developHref?: string;
  /** This value's buttons, over the section's (`{ mode: false }`). */
  tools?: PlaygroundTools;
  /** Its background: the dotted stage (default), or none, so the place it stands in keeps its own (the owner,
   *  2026-11-28: a page header's art, At a glance's tile). */
  background?: 'dots' | 'none';
  /** Its figure is whole in the markup and fills the block (a pattern the server drew): shown at first paint, with
   *  nothing to fit or wait for (the owner, 2026-12-19: "the header takes no time to be displayed, not the playground"). */
  drawn?: boolean;
  /** Its figure is a device stage (src/server/device-stage.ts): it fills the block and places its device itself.
   *  `settings`: its controls fold away, and a button in the bottom corner, under the mode's, opens them (the owner,
   *  2026-12-25); `still`: it has none. */
  staged?: 'settings' | 'still';
  /** Its figure is a layout the reader builds (./builder): the components to add, over the figure, and the panel beside it
   *  that edits the one chosen. Their markup is the page's (src/server/builder.ts). */
  builder?: { palette: string; panel: string };
}

export interface PlaygroundsOptions {
  /** The section's id (`property-size`), the prefix of its code views' ids. */
  id: string;
  /** The component's slug: the block is its catalog visual, upgraded by its catalog module. */
  slug: string;
  values: readonly PlaygroundValue[];
  tools?: PlaygroundTools;
  /** Side by side rather than one under the other. */
  row?: boolean;
  /** The frameworks' logos and names, for the code view's framework menu. */
  frameworks?: readonly { id: string; label: string; logo: string }[];
}

const escape = (value: string) => value.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);
// playground__reveal: shown when the pointer or keyboard focus is in the block (property-block.css).
const tool = (kind: string, icon: string, label: string, extra = '') =>
  `<button type="button" class="playground__tool playground__tool--${kind} playground__reveal" data-icon="${icon}" aria-label="${escape(label)}"${extra}></button>`;

// The block's last child: a block stays its group's first and last child (its corners). A stage's comes right after its
// figure: it shows before its code is parsed.
const FIRST_FIT_CALL = '<script>window.playgroundFirstFit?.(document.currentScript.parentElement)</script>';
/**
 * For the head of a page with playgrounds, before its body: figures the server has drawn are fitted and shown as the
 * page is parsed, before any script loads (the owner, 2026-11-29).
 */
export const FIRST_FIT = `<script>(() => { const fit = ${fitFigure.toString()}; const first = ${firstFit.toString()}; window.playgroundFirstFit = block => first(block, fit); })();</script>`;

export function renderPlayground(options: PlaygroundsOptions, value: PlaygroundValue): string {
  const tools = { ...options.tools, ...value.tools };
  const codeId = `${options.id}-${value.key}-code`;
  const codes = value.codes ?? [];
  const hasCode = codes.length > 0 || Boolean(value.codeUrl);
  // A value that shows open starts with its open button off (the component turns it on once it closes).
  const openIcon = typeof tools.open === 'string' ? tools.open : tools.open?.icon;
  const steps = typeof tools.open === 'object' ? tools.open.steps : undefined;
  const openExtra = steps?.length ? ` data-playground-steps="${escape(JSON.stringify(steps))}"` : ' disabled';
  const placed: [PlaygroundCorner, string][] = [
    ...(openIcon ? [[cornerOf('open', tools.open), tool('open', openIcon, `Open the ${value.name}`, openExtra)]] as [PlaygroundCorner, string][] : []),
    ...(hasCode && tools.code !== false ? [[cornerOf('code', tools.code), tool('code', 'code', 'Show the code', ` aria-expanded="false" aria-controls="${codeId}"`)]] as [PlaygroundCorner, string][] : []),
    ...(tools.mode !== false ? [[cornerOf('mode', tools.mode), tool('mode', 'bedtime', 'Show this block in the other mode')]] as [PlaygroundCorner, string][] : []),
    // The controls' place: controls.ts puts the controls' icon buttons in it, made as the corner's other buttons.
    ...(tools.controls ? [[tools.controls.at ?? 'top-start', `<div class="playground__controls" data-playground-controls="${escape('ref' in tools.controls ? `#${tools.controls.ref}` : JSON.stringify(tools.controls))}"></div>`]] as [PlaygroundCorner, string][] : []),
    ...(tools.options ?? []).map(option => [option.at ?? 'top-start', tool('option', option.icon, option.label,
      ` aria-pressed="false" data-playground-option="${escape(option.attribute)}" data-playground-target="m-${escape(options.slug)}"`)] as [PlaygroundCorner, string]),
  ];
  // Under the mode's: a stage's corner is a column (device-stage.css).
  if (value.staged === 'settings') placed.push(['bottom-start', tool('settings', 'settings', 'Settings', ' aria-expanded="false"')]);
  // Each corner that holds a button, its buttons in order.
  const buttons = (['top-start', 'top-end', 'bottom-start', 'bottom-end'] as const)
    .map(at => [at, placed.filter(([placedAt]) => placedAt === at).map(([, html]) => html).join('')] as const)
    .filter(([, html]) => html)
    .map(([corner, html]) => `<div class="playground__corner playground__corner--${corner}">${html}</div>`).join('');
  const frameworks = (options.frameworks ?? []).filter(framework =>
    codes.length ? codes.some(code => code.framework === framework.id) : (value.codeFrameworks ?? []).includes(framework.id));
  const menu = (codes.length > 1 || frameworks.length > 1)
    ? `<button type="button" class="playground__tool playground__tool--framework playground__reveal" aria-label="Framework" aria-haspopup="menu"></button>`
      + `<span class="playground__frameworks" hidden>${frameworks.map(framework => `<span data-framework="${framework.id}" data-label="${escape(framework.label)}">${framework.logo}</span>`).join('')}</span>`
    : '';
  const view = codes.length
    ? `<div class="playground__code" id="${codeId}" hidden>${codes.map((code, index) => `<pre class="playground__source" data-framework="${code.framework}"${code.options !== undefined ? ` data-options="${escape(code.options)}"` : ''}${index ? ' hidden' : ''}>${code.html}</pre>`).join('')}${menu}</div>`
    : value.codeUrl
      ? `<div class="playground__code" id="${codeId}" data-code-url="${escape(value.codeUrl)}"${value.developHref ? ` data-develop-href="${escape(value.developHref)}"` : ''} hidden>${menu}</div>`
      : '';
  return `<div class="catalog-visual catalog-visual--${options.slug} property-stage playground${value.background === 'none' ? ' playground--no-background' : ''}${value.staged ? ' playground--staged' : ''}${value.builder ? ' playground--builder' : ''}"${value.drawn ? ' data-playground-fitted' : ''}>${buttons}${value.builder ? `<div class="playground__builder playground__builder--palette">${value.builder.palette}</div>` : ''}${value.figure}${value.drawn || !value.staged ? '' : FIRST_FIT_CALL}${value.builder ? `<div class="playground__builder playground__builder--panel">${value.builder.panel}</div>` : ''}${view}${value.drawn || value.staged ? '' : FIRST_FIT_CALL}</div>`;
}

export function renderPlaygrounds(options: PlaygroundsOptions): string {
  return `<div class="playground-group${options.row ? ' playground-group--row' : ''}">${options.values.map(value => renderPlayground(options, value)).join('')}</div>`;
}

/** An item of a scene: its markup, laid out by the page's flat layout (renderers/layers.ts measures it). */
export interface PlaygroundSceneItem {
  html: string;
}

/**
 * A scene: items in the page's flat layout, with a button that shows their layers from the side
 * (renderers/layers.ts).
 */
export function renderPlaygroundScene(options: { label: string; renderer: 'layers'; items: readonly PlaygroundSceneItem[]; class?: string }): string {
  const items = options.items.map(item => `<div class="playground__item" data-scene-item>${item.html}</div>`).join('');
  // Its turn button, at the top end: the side view (features.ts, withRenderer).
  const turn = `<div class="playground__corner playground__corner--top-end">${tool('turn', 'layers', 'Show each part at its elevation', ' aria-pressed="false"')}</div>`;
  return `<div class="playground playground--scene${options.class ? ` ${options.class}` : ''}" data-playground-renderer="${options.renderer}" role="region" aria-label="${escape(options.label)}">${turn}<div class="playground__scene">${items}</div></div>`;
}
