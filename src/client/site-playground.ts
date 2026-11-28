// md3.io's playgrounds (components/playground) on its Overview pages: the site's icons, its copy, its framework
// choice (saved as the documentation's chips save it, docs-frameworks.ts) and its appearance.
import type { PlaygroundConfig } from './components/playground';
import { rootAppearance, rootFramework } from './components/playground/adapters';
import { symbols } from '../shared/icons';
import { copyText } from './site';

export const sitePlayground = (element: HTMLElement): PlaygroundConfig => ({
  element,
  icons: { ...symbols, copy: symbols.contentCopy, copied: symbols.check, failed: symbols.close, code: symbols.code, preview: symbols.visibility, light: symbols.lightMode, dark: symbols.bedtime },
  copy: copyText,
  framework: rootFramework('md3-example-framework'),
  appearance: rootAppearance(),
});
