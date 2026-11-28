// The property blocks' server markup, which createPropertyBlock (./index.ts) takes over in the browser. The
// server passes what it alone can make: the value's figure, its code highlighted per framework, the frameworks'
// logos. Each icon button is a placeholder the browser makes material's icon button.

export interface PropertyBlockTools {
  /** An icon button at the top left that opens the value again (a component that closes), with this icon. */
  open?: string;
  /** The code button at the top right (on when the value has code). */
  code?: boolean;
  /** The block's own light or dark mode, at the bottom left (default true). */
  mode?: boolean;
}

export interface PropertyBlockValue {
  /** The value's id within its section (`small`), for the code view's id. */
  key: string;
  /** The value's name, lower case, for the open button's label (`small dialog`). */
  name: string;
  /** The figure: the live component and its number. */
  figure: string;
  /** Its code per framework, already highlighted: `<code>` markup. Vanilla first is the one shown at first. */
  codes?: readonly { framework: string; html: string }[];
  /** This value's buttons, over the section's (`{ mode: false }`). */
  tools?: PropertyBlockTools;
}

export interface PropertyBlocksOptions {
  /** The section's id (`property-size`), the prefix of its code views' ids. */
  id: string;
  /** The component's slug: the block is its catalog visual, upgraded by its catalog module. */
  slug: string;
  values: readonly PropertyBlockValue[];
  tools?: PropertyBlockTools;
  /** Side by side rather than one under the other. */
  row?: boolean;
  /** The frameworks' logos and names, for the code view's framework menu. */
  frameworks?: readonly { id: string; label: string; logo: string }[];
}

const escape = (value: string) => value.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);
// property-reveal: shown when the pointer or keyboard focus is in the block (property-block.css).
const tool = (kind: string, icon: string, label: string, extra = '') =>
  `<button type="button" class="property-tool property-tool--${kind} property-reveal" data-icon="${icon}" aria-label="${escape(label)}"${extra}></button>`;

export function renderPropertyBlock(options: PropertyBlocksOptions, value: PropertyBlockValue): string {
  const tools = { ...options.tools, ...value.tools };
  const codeId = `${options.id}-${value.key}-code`;
  const codes = value.codes ?? [];
  // A value that shows open starts with its open button off (the component turns it on once it closes).
  const buttons = (tools.open ? tool('open', tools.open, `Open the ${value.name}`, ' disabled') : '')
    + (codes.length && tools.code !== false ? tool('code', 'code', 'Show the code', ` aria-expanded="false" aria-controls="${codeId}"`) : '')
    + (tools.mode !== false ? tool('mode', 'bedtime', 'Show this block in the other mode') : '');
  const frameworks = (options.frameworks ?? []).filter(framework => codes.some(code => code.framework === framework.id));
  const menu = codes.length > 1
    ? `<button type="button" class="property-tool property-tool--framework property-reveal" aria-label="Framework" aria-haspopup="menu"></button>`
      + `<span class="property-frameworks" hidden>${frameworks.map(framework => `<span data-framework="${framework.id}" data-label="${escape(framework.label)}">${framework.logo}</span>`).join('')}</span>`
    : '';
  const view = codes.length
    ? `<div class="property-code-view" id="${codeId}" hidden>${codes.map((code, index) => `<pre class="property-code" data-framework="${code.framework}"${index ? ' hidden' : ''}>${code.html}</pre>`).join('')}${menu}</div>`
    : '';
  return `<div class="catalog-visual catalog-visual--${options.slug} property-stage property-stage--apart">${buttons}${value.figure}${view}</div>`;
}

export function renderPropertyBlocks(options: PropertyBlocksOptions): string {
  return `<div class="property-stages${options.row ? ' property-stages--row' : ''}">${options.values.map(value => renderPropertyBlock(options, value)).join('')}</div>`;
}
