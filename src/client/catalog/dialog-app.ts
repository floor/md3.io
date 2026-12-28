// The photos a dialog asks about before they go for good (src/server/dialog-screens.ts). The dialog is dialog.ts's: the app
// gives it its title, and hears how it closed.
import { $ } from './app-rows';
import { glide } from './motion';

type Box = HTMLElement & { checked?: boolean };
/** The dialog has closed: `detail` is whether its confirming action closed it. */
export const DIALOG_CLOSED = 'catalog-dialog-closed';

export const runDeleteApp = (scene: HTMLElement): (() => void) => {
  const stop = new AbortController(), { signal } = stop, bar = $(scene, 'm-app-bar'), grid = $(scene, '[data-picks]'), none = $(scene, '[data-none]');
  const picks = () => [...grid.querySelectorAll<HTMLElement>('[data-pick]')], boxOf = (pick: HTMLElement) => $<Box>(pick, 'm-checkbox');
  // Before a box is defined, its attribute says it.
  const isOn = (pick: HTMLElement) => boxOf(pick).checked ?? boxOf(pick).hasAttribute('checked');
  const picked = () => picks().filter(isOn);
  const show = () => {
    const count = picked().length;
    for (const pick of picks()) pick.classList.toggle('is-picked', isOn(pick));
    bar.setAttribute('headline', count ? `${count} selected` : 'Photos');
    for (const button of bar.querySelectorAll<HTMLElement>('m-icon-button')) button.hidden = !count;
    scene.dataset.dialogTitle = `Delete ${count} photo${count === 1 ? '' : 's'} for good?`;
  };
  grid.addEventListener('change', show, { signal });
  // The photo picks as its box does.
  grid.addEventListener('click', event => {
    const pick = (event.target as Element).closest<HTMLElement>('[data-pick]');
    if (!pick || (event.target as Element).closest('m-checkbox')) return;
    boxOf(pick).checked = !isOn(pick);
    show();
  }, { signal });
  $(bar, '[data-clear]').addEventListener('click', () => { for (const pick of picked()) boxOf(pick).checked = false; show(); picks()[0] && boxOf(picks()[0]!).focus({ preventScroll: true }); }, { signal });
  scene.addEventListener(DIALOG_CLOSED, event => {
    if (!(event as CustomEvent<boolean>).detail) return;
    const gone = picked(), focused = scene.contains(document.activeElement);
    glide(picks().filter(pick => !gone.includes(pick)), () => { for (const pick of gone) pick.remove(); });
    none.hidden = !!picks().length;
    show();
    if (!focused) return;
    if (!none.hidden) none.tabIndex = -1;
    (none.hidden ? boxOf(picks()[0]!) : none).focus({ preventScroll: true });
  }, { signal });
  show();
  return () => stop.abort();
};
