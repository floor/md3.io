// The documentation's framework chips (document.eta): material's filter chip set, the same
// picker as the playgrounds. The choice is :root[data-framework], which
// the head script sets before paint (base.eta) and the page's CSS reads to show that
// framework's examples and steps; a chip saves it for the whole site.
import 'material/elements/css/chips';
import { defineChips } from 'material/elements';
import { applyTheme } from '../theme/theme-sheets';
import { onAppearance } from './appearance';
import { registerPage, replacePageURL } from '../page-lifecycle';
registerPage('docs-frameworks', (content, life) => {
  defineChips();
  const root = document.documentElement;
  const FRAMEWORK = 'md3-example-framework';
  const chips = content.querySelector<HTMLElement & { value: unknown }>('.docs-frameworks m-chips.framework-chips');
  if (chips) {
    chips.value = root.dataset.framework ?? 'vanilla';
    life.events(chips).addEventListener('change', event => {
      const value = (event as CustomEvent<{ value?: unknown }>).detail?.value ?? chips.value;
      const framework = String(Array.isArray(value) ? value[0] ?? '' : value ?? '');
      if (!framework || framework === root.dataset.framework) return;
      root.dataset.framework = framework;
      try { localStorage.setItem(FRAMEWORK, framework); } catch { /* Storage may be unavailable. */ }
      // The address keeps the choice when it named one (a shared link stays true to the page).
      const url = new URL(location.href);
      if (url.searchParams.has('framework')) { url.searchParams.set('framework', framework); replacePageURL(url); }
    });
  }
  // The chips row is a material scope: it follows the header's theme and mode, as on the
  // component pages (its first frame is themed by the row's own parse-time script).
  const scopes = [...content.querySelectorAll<HTMLElement>('.docs-frameworks')];
  life.add(onAppearance(({ theme, mode }) => {
    for (const scope of scopes) scope.dataset.themeMode = mode;
    void applyTheme(document, theme, scopes);
  }));

});
