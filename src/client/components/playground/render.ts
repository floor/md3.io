// The property blocks' server markup, which createPlayground (./index.ts) takes over in the browser. The
// server passes what it alone can make: the value's figure, its code highlighted per framework, the frameworks'
// logos. Each icon button is a placeholder the browser makes material's icon button.

/** A corner of the block, in the reading direction. */
export type PlaygroundCorner = 'top-start' | 'top-end' | 'bottom-start' | 'bottom-end';
/** A button's settings: on or off, or where it sits (and, for the open button, its icon). */
type Placed = { at?: PlaygroundCorner };

/**
 * The block's icon buttons, each in a corner; a corner holds several side by side. A section sets them for its
 * blocks, a value over its section's (the owner, 2026-11-28: each block fully configurable).
 */
export interface PlaygroundTools {
  /** Opens the value again (a component that closes): its icon, or its icon and corner (default top-start). */
  open?: string | (Placed & { icon: string });
  /** Shows the code in the value's place (on when the value has code; default top-end). */
  code?: boolean | Placed;
  /** The block's own light or dark mode (default on, bottom-start). */
  mode?: boolean | Placed;
}

const DEFAULT_CORNERS: Record<'open' | 'code' | 'mode', PlaygroundCorner> = { open: 'top-start', code: 'top-end', mode: 'bottom-start' };
const cornerOf = (kind: 'open' | 'code' | 'mode', setting: unknown): PlaygroundCorner =>
  (typeof setting === 'object' && setting && 'at' in setting && (setting as Placed).at) || DEFAULT_CORNERS[kind];

export interface PlaygroundValue {
  /** The value's id within its section (`small`), for the code view's id. */
  key: string;
  /** The value's name, lower case, for the open button's label (`small dialog`). */
  name: string;
  /** The figure: the live component and its number. */
  figure: string;
  /** Its code per framework, already highlighted: `<code>` markup. Vanilla first is the one shown at first. */
  codes?: readonly { framework: string; html: string }[];
  /** This value's buttons, over the section's (`{ mode: false }`). */
  tools?: PlaygroundTools;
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

export function renderPlayground(options: PlaygroundsOptions, value: PlaygroundValue): string {
  const tools = { ...options.tools, ...value.tools };
  const codeId = `${options.id}-${value.key}-code`;
  const codes = value.codes ?? [];
  // A value that shows open starts with its open button off (the component turns it on once it closes).
  const openIcon = typeof tools.open === 'string' ? tools.open : tools.open?.icon;
  const placed: [PlaygroundCorner, string][] = [
    ...(openIcon ? [[cornerOf('open', tools.open), tool('open', openIcon, `Open the ${value.name}`, ' disabled')]] as [PlaygroundCorner, string][] : []),
    ...(codes.length && tools.code !== false ? [[cornerOf('code', tools.code), tool('code', 'code', 'Show the code', ` aria-expanded="false" aria-controls="${codeId}"`)]] as [PlaygroundCorner, string][] : []),
    ...(tools.mode !== false ? [[cornerOf('mode', tools.mode), tool('mode', 'bedtime', 'Show this block in the other mode')]] as [PlaygroundCorner, string][] : []),
  ];
  // Each corner that holds a button, its buttons in order.
  const buttons = (['top-start', 'top-end', 'bottom-start', 'bottom-end'] as const)
    .map(corner => [corner, placed.filter(([at]) => at === corner).map(([, html]) => html).join('')] as const)
    .filter(([, html]) => html)
    .map(([corner, html]) => `<div class="playground__corner playground__corner--${corner}">${html}</div>`).join('');
  const frameworks = (options.frameworks ?? []).filter(framework => codes.some(code => code.framework === framework.id));
  const menu = codes.length > 1
    ? `<button type="button" class="playground__tool playground__tool--framework playground__reveal" aria-label="Framework" aria-haspopup="menu"></button>`
      + `<span class="playground__frameworks" hidden>${frameworks.map(framework => `<span data-framework="${framework.id}" data-label="${escape(framework.label)}">${framework.logo}</span>`).join('')}</span>`
    : '';
  const view = codes.length
    ? `<div class="playground__code" id="${codeId}" hidden>${codes.map((code, index) => `<pre class="playground__source" data-framework="${code.framework}"${index ? ' hidden' : ''}>${code.html}</pre>`).join('')}${menu}</div>`
    : '';
  return `<div class="catalog-visual catalog-visual--${options.slug} property-stage playground">${buttons}${value.figure}${view}</div>`;
}

export function renderPlaygrounds(options: PlaygroundsOptions): string {
  return `<div class="playground-group${options.row ? ' playground-group--row' : ''}">${options.values.map(value => renderPlayground(options, value)).join('')}</div>`;
}

/** An item of a scene: its markup and where it sits (renderers/three.ts). */
export interface PlaygroundSceneItem {
  html: string;
  /** From the scene's centre, in CSS pixels: x to the right, y down, z towards the viewer. */
  at: readonly [number, number, number];
  /** In degrees, around x, y and z. */
  turn?: readonly [number, number, number];
  /** Its drift's amplitude, in CSS pixels (default 8). */
  float?: number;
}

/**
 * A scene: items drawn in 3D by a renderer (three.js), rendered flat here, which is the first paint, the
 * fallback, and what stays with reduced motion.
 */
export function renderPlaygroundScene(options: { label: string; renderer: 'three'; items: readonly PlaygroundSceneItem[]; class?: string }): string {
  const items = options.items.map(item => `<div class="playground__item" data-scene-item data-at="${item.at.join(' ')}"${item.turn ? ` data-turn="${item.turn.join(' ')}"` : ''}${item.float !== undefined ? ` data-float="${item.float}"` : ''}>${item.html}</div>`).join('');
  return `<div class="playground playground--scene${options.class ? ` ${options.class}` : ''}" data-playground-renderer="${options.renderer}" role="region" aria-label="${escape(options.label)}"><div class="playground__scene">${items}</div></div>`;
}
