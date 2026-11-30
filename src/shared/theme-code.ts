import { resolveTheme, THEME_COLORS, THEME_STYLES, normalizeContrast } from './theme-choice';
export interface ThemeCodeContext { theme?: string; mode?: string; contrast?: string }
/** Standalone example code: every generated style uses material's public seed API. */
export function themeImports(context: ThemeCodeContext): string {
  const choice = resolveTheme(context.theme);
  return choice.style === 'rainbow' || choice.style === 'fruit-salad'
    ? `import 'material/themes/${choice.style}';\n${context.contrast && context.contrast !== 'standard' ? `import 'material/themes/${choice.style}-contrast';\n` : ''}`
    : "import { createSchemeByName } from 'material/theme/variants';\nimport { applyScheme } from 'material/theme';\n";
}
export function themeSetup(context: ThemeCodeContext): string {
  const choice = resolveTheme({ theme: context.theme, contrast: context.contrast });
  const mode = context.mode === 'dark' ? 'dark' : 'light';
  const contrast = normalizeContrast(choice.contrast);
  const attrs = `document.documentElement.dataset.theme = '${choice.theme}';\ndocument.documentElement.dataset.themeMode = '${mode}';\ndocument.documentElement.dataset.themeContrast = '${contrast}';\n`;
  const variant = THEME_STYLES.find(s => s.id === choice.style)!.variant;
  if (!variant) return attrs;
  const seed = THEME_COLORS.find(c => c.id === choice.color)!.seed;
  return attrs + `applyScheme(createSchemeByName('${seed}', { variant: '${variant}', mode: '${mode}', contrast: ${contrast === 'high' ? 1 : contrast === 'medium' ? 0.5 : 0} }));\n`;
}

/** A removable setup block, so changing appearance preserves edits to the example itself. */
export function stripThemeCode(source: string): string {
  return source.replace(/\/\/ Theme choice\n[\s\S]*?\/\/ End theme choice\n/g, '')
    .replace(/<!-- Theme choice -->\n[\s\S]*?<!-- End theme choice -->\n/g, '')
    .replace(/^\s*import ['"]material\/themes\/[^'"]+['"];?\n/gm, '')
    .replace(/^\s*document\.documentElement\.dataset\.(?:theme|themeMode|themeContrast)\s*=.*;\n/gm, '');
}
export function codeWithTheme(framework: string, code: string, context: ThemeCodeContext): string {
  let source = stripThemeCode(code);
  const imports = (!/import ['"]material\/styles\/base['"]/.test(source) ? "import 'material/styles/base';\n" : '') + themeImports(context);
  const block = (text: string) => `// Theme choice\n${text}// End theme choice\n`;
  const setup = themeSetup(context);
  if (framework === 'vanilla') return block(imports + setup) + source;
  if (framework === 'html') return `<!-- Theme choice -->\n<script type="module">\n${imports}${setup}</script>\n<!-- End theme choice -->\n` + source;
  const hook = framework === 'react' ? 'useEffect' : framework === 'vue' ? 'onMounted' : 'onMount';
  const library = framework === 'react' ? 'react' : framework === 'solid' ? 'solid-js' : framework;
  const hasHook = new RegExp(`import\\s*\\{[^}]*\\b${hook}\\b[^}]*\\}\\s*from\\s*['\"]${library}['\"]`).test(source);
  const hookImport = hasHook ? '' : `import { ${hook} } from '${library}';\n`;
  const call = `${hook}(() => {\n${setup.trimEnd().split('\n').map(line => '  ' + line).join('\n')}\n}${framework === 'react' ? ', []' : ''});\n`;
  if (framework === 'vue' || framework === 'svelte') return source.replace(/(<script[^>]*>\n)/, '$1' + block(imports + hookImport + call));
  source = source.replace(/(export function Example\([^)]*\)\s*{\n)/, '$1' + block(call));
  return block(imports + hookImport) + source;
}
