import { resolveTheme, THEME_COLORS, THEME_STYLES, normalizeContrast } from './theme-choice';
export interface ThemeCodeContext { theme?: string; mode?: string; contrast?: string }
export function themeImports(context: ThemeCodeContext): string {
  const choice = resolveTheme(context.theme);
  return choice.color === 'purple'
    ? `${choice.style === 'baseline' ? '' : `import 'material/themes/${choice.style}';\n`}${context.contrast && context.contrast !== 'standard' ? `import 'material/themes/${choice.style}-contrast';\n` : ''}`
    : "import { createSchemeByName } from 'material/theme/variants';\nimport { applyScheme } from 'material/theme';\n";
}
export function themeSetup(context: ThemeCodeContext): string {
  const choice = resolveTheme({ theme: context.theme, contrast: context.contrast });
  const mode = context.mode === 'dark' ? 'dark' : 'light';
  const contrast = normalizeContrast(choice.contrast);
  if (choice.color === 'purple') return `document.documentElement.dataset.theme = '${choice.theme}';\ndocument.documentElement.dataset.themeMode = '${mode}';\n${contrast !== 'standard' ? `document.documentElement.dataset.themeContrast = '${contrast}';\n` : ''}`;
  const variant = THEME_STYLES.find(s => s.id === choice.style)!.variant;
  const seed = THEME_COLORS.find(c => c.id === choice.color)!.seed;
  return `applyScheme(createSchemeByName('${seed}', { variant: '${variant}', mode: '${mode}', contrast: ${contrast === 'high' ? 1 : contrast === 'medium' ? 0.5 : 0} }));\n`;
}
/** Only full examples need seed setup. Purple and property figures keep their existing code. */
export function codeWithTheme(framework: string, code: string, context: ThemeCodeContext): string {
  const choice = resolveTheme(context.theme);
  if (choice.color === 'purple') return code;
  let source = code.replace(/^\s*import ['"]material\/themes\/[^'"]+['"];?\n/gm, '')
    .replace(/^\s*document\.documentElement\.dataset\.(?:theme|themeMode|themeContrast)\s*=.*;\n/gm, '');
  const imports = themeImports(context);
  const setup = themeSetup(context);
  const insertAfterImports = (text: string, addition: string) => {
    const matches = [...text.matchAll(/^\s*import[^\n]*;\n/gm)];
    const last = matches.at(-1);
    const at = last ? last.index! + last[0].length : 0;
    return text.slice(0, at) + addition + text.slice(at);
  };
  if (framework === 'vanilla') return insertAfterImports(source, imports + '\n' + setup);
  if (framework === 'html') return source.replace(/(<script type="module">\n)([\s\S]*?)(<\/script>)/, (_, open, script, close) => open + insertAfterImports(script, imports + setup) + close);
  const hook = framework === 'react' ? 'useEffect' : framework === 'vue' ? 'onMounted' : 'onMount';
  const library = framework === 'react' ? 'react' : framework === 'solid' ? 'solid-js' : framework;
  const hasHook = new RegExp(`import\\s*\\{[^}]*\\b${hook}\\b[^}]*\\}\\s*from\\s*['\"]${library}['\"]`).test(source);
  const hookImport = hasHook ? '' : `import { ${hook} } from '${library}';\n`;
  const call = `${hook}(() => ${setup.trim().replace(/;$/, '')}${framework === 'react' ? ', []' : ''});\n`;
  if (framework === 'vue' || framework === 'svelte') return source.replace(/(<script[^>]*>\n)/, '$1' + imports + hookImport + call);
  source = insertAfterImports(source, imports + hookImport);
  return source.replace(/(export function Example\([^)]*\)\s*{\n)/, '$1' + call);
}
