// The Export theme dialog and the reset buttons of the Styles pages with theme controls
// (src/server/shells/styles-theme.eta). The dialog only reads the store; a reset writes to it.
import { themeLabel } from '../../shared/theme-choice';
import { sections, sectionKeys, serialize, toCss, toTokens, type ThemeState } from '../../shared/theme-state';
import { themeBase, themeStore, enterThemePage } from '../theme/theme-store';
import { registerPage } from '../page-lifecycle';
export const announce = (message: string) => { const status = document.querySelector('#styles-status'); if (status) status.textContent = message; };
export const themeName = themeLabel;

export async function copy(text: string, what: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); announce(`Copied ${what}`); return true; }
  catch { announce(`Could not copy ${what}`); return false; }
}

export const shareLink = (state: ThemeState) => `${location.origin}/styles/?theme=${serialize(state)}`;

export const changes = (state: ThemeState) => sectionKeys.flatMap(key => {
  const value = state[key];
  return value === undefined ? [] : [{ key, label: sections[key].label, href: sections[key].href, summary: sections[key].summary(value as never, themeBase) }];
});
registerPage('styles-panel', (content, life) => {
  enterThemePage();

  // ─── Export ─────────────────────────────────────────────────────────

  const exportDialog = content.querySelector<HTMLDialogElement>('#styles-export');
  if (exportDialog) {
    const css = exportDialog.querySelector<HTMLElement>('#styles-export-css')!;
    const link = exportDialog.querySelector<HTMLInputElement>('#styles-export-link')!;
    const summary = exportDialog.querySelector<HTMLElement>('#styles-export-summary')!;
    const resets = exportDialog.querySelector<HTMLElement>('#styles-export-resets')!;
    const render = (state: ThemeState) => {
      css.textContent = toCss(state, themeBase);
      link.value = shareLink(state);
      const changed = changes(state);
      summary.textContent = `${themeName(state.base)}, ${state.mode}${changed.length ? ` · ${changed.map(change => `${change.label}: ${change.summary}`).join(' · ')}` : ' · no changes yet'}`;
      resets.querySelectorAll('[data-theme-reset]:not([data-theme-reset=""])').forEach(button => button.remove());
      resets.prepend(...changed.map(change => {
        const button = Object.assign(document.createElement('button'), { type: 'button', className: 'ui-btn', textContent: `Reset ${change.label.toLowerCase()}` });
        button.dataset.themeReset = change.key;
        return button;
      }));
    };
    life.add(themeStore.subscribe(state => { if (exportDialog.open) render(state); }));
    life.events(document).addEventListener('click', event => {
      if (!(event.target as Element | null)?.closest('[data-open-export]')) return;
      render(themeStore.get());
      exportDialog.showModal();
    });
    life.events(exportDialog.querySelector('#styles-export-close')!).addEventListener('click', () => exportDialog.close());
    // A click on the backdrop (the dialog itself, outside its panel) closes it.
    life.events(exportDialog).addEventListener('click', event => { if (event.target === exportDialog) exportDialog.close(); });
    life.events(exportDialog.querySelector('#styles-export-copy')!).addEventListener('click', () => copy(css.textContent ?? '', 'the theme CSS'));
    life.events(exportDialog.querySelector('#styles-export-copy-link')!).addEventListener('click', () => copy(link.value, 'the share link'));
    life.events(exportDialog.querySelector('#styles-export-download')!).addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([css.textContent ?? ''], { type: 'text/css' }));
      Object.assign(document.createElement('a'), { href: url, download: 'mtrl-theme.css' }).click();
      life.add(() => URL.revokeObjectURL(url));
      life.timeout(() => URL.revokeObjectURL(url), 1000);
      announce('Downloading mtrl-theme.css');
    });
  }

  // Reset buttons anywhere on a Styles page: data-theme-reset="shape", or "" for everything.
  life.events(document).addEventListener('click', event => {
    const button = (event.target as Element | null)?.closest<HTMLElement>('[data-theme-reset]');
    if (!button) return;
    const section = button.dataset.themeReset as keyof typeof sections | '';
    const scope = button.closest('dialog') ?? button.closest<HTMLElement>('[data-reset-scope]');
    themeStore.reset(section || undefined);
    // The button may be gone with what it reset: keep focus nearby.
    if (!button.isConnected) (scope?.querySelector<HTMLElement>('[data-theme-reset=""]') ?? scope as HTMLElement | null)?.focus();
    announce(section ? `${sections[section].label} reset to the material library's values` : 'Theme reset to the material library\'s baseline');
  });
});
