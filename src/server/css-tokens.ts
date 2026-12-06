// Read custom properties without loading the server token catalog.
export interface CssBlock {
  /** Enclosing at-rules and the selector, outermost first: ['@layer mtrl.base', ':root']. */
  path: string[];
  declarations: Map<string, string>;
}

/** Every rule block of a stylesheet with its custom-property and other declarations. */
export function parseCss(css: string): CssBlock[] {
  const blocks: CssBlock[] = [];
  const stack: string[] = [];
  let buffer = '';
  let quote = '';
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const ch of source) {
    if (quote) { buffer += ch; if (ch === quote) quote = ''; continue; }
    if (ch === '"' || ch === "'") { quote = ch; buffer += ch; continue; }
    if (ch === '{') { stack.push(buffer.trim()); buffer = ''; }
    else if (ch === '}') {
      const selector = stack.pop() ?? '';
      if (buffer.trim()) blocks.push({ path: [...stack, selector], declarations: parseDeclarations(buffer) });
      buffer = '';
    }
    // A statement at-rule (`@layer a, b;`, `@import …;`) outside any block.
    else if (ch === ';' && stack.length === 0) buffer = '';
    else buffer += ch;
  }
  return blocks;
}

/** `a: 1; b: var(--x, 2)` → Map; splits on `;` outside parentheses and strings. */
export function parseDeclarations(text: string): Map<string, string> {
  const declarations = new Map<string, string>();
  let depth = 0;
  let quote = '';
  let current = '';
  const flush = () => {
    const colon = current.indexOf(':');
    if (colon > 0) declarations.set(current.slice(0, colon).trim(), current.slice(colon + 1).trim());
    current = '';
  };
  for (const ch of text) {
    if (quote) { if (ch === quote) quote = ''; }
    else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ';' && depth === 0) { flush(); continue; }
    current += ch;
  }
  flush();
  return declarations;
}

