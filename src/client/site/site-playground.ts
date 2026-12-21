// md3.io's playgrounds (playground) on its Overview pages: the site's icons, its copy, its framework
// choice (saved as the documentation's chips save it, docs-frameworks.ts) and its appearance.
import type { PlaygroundConfig } from '../playground/index';
import { rootAppearance, rootFramework } from '../playground/adapters';
import { symbols } from '../../shared/icons';
import { copyText } from '../site';

export const sitePlayground = (element: HTMLElement): PlaygroundConfig => ({
  element,
  icons: { ...symbols, copy: symbols.contentCopy, copied: symbols.check, failed: symbols.close, code: symbols.code, preview: symbols.visibility, light: symbols.lightMode, dark: symbols.bedtime },
  copy: copyText,
  framework: rootFramework('md3-example-framework'),
  appearance: rootAppearance(),
});
