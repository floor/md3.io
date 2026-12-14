// The scroll fields card and overview figures: <m-scroll-field>.
import 'material/elements/css/scroll-field';
import { defineScrollField } from 'material/components/scroll-field/element';

export interface ScrollFieldModeHost {
  mode?: string;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
}

function readScrollFieldMode(field: ScrollFieldModeHost): string {
  return field.mode ?? field.getAttribute('mode') ?? 'scroll';
}

/** Prefer the live mode so self-transitions (e.g. Escape) stay in sync. */
export function toggleScrollFieldMode(field: ScrollFieldModeHost, current = readScrollFieldMode(field)): 'scroll' | 'input' {
  const next: 'scroll' | 'input' = current === 'input' ? 'scroll' : 'input';
  field.mode = next;
  field.setAttribute('mode', next);
  return next;
}

export function wireScrollFieldModeToggle(
  field: ScrollFieldModeHost & EventTarget,
  button: Pick<HTMLElement, 'setAttribute'> & EventTarget,
): void {
  const sync = (mode: string) => {
    if (field.getAttribute('mode') !== mode) field.setAttribute('mode', mode);
    button.setAttribute('aria-pressed', String(mode === 'input'));
  };
  field.addEventListener('mode', (event: Event) => {
    const detailMode = (event as CustomEvent<{ mode?: string }>).detail?.mode;
    sync(detailMode ?? field.mode ?? 'scroll');
  });
  // The press can blur the field and switch it back to scroll before click.
  let modeAtPress: string | undefined;
  button.addEventListener('pointerdown', event => {
    const pointer = event as PointerEvent;
    if (pointer.isPrimary && pointer.button === 0) modeAtPress = readScrollFieldMode(field);
  });
  button.addEventListener('pointercancel', () => { modeAtPress = undefined; });
  button.addEventListener('click', event => {
    const mode = (event as MouseEvent).detail > 0 ? modeAtPress : undefined;
    modeAtPress = undefined;
    sync(toggleScrollFieldMode(field, mode));
  });
}

export const define = (visual?: Element): void => {
  defineScrollField();
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  if (visual?.querySelector('m-divider')) void import('./divider').then(scene => scene.define());
  if (visual?.querySelector('m-chips')) void import('./chips').then(scene => scene.define());
  if (visual?.querySelector('m-icon-button')) void import('./icon-button').then(scene => scene.define());
  if (visual?.querySelector('m-button')) void import('./button').then(scene => scene.define());

  // Wire the keyboard-input toggle icon button next to its paired scroll field.
  for (const pair of visual?.querySelectorAll('[data-scroll-toggle-pair]') ?? []) {
    const button = pair.querySelector('[data-scroll-mode-toggle]') as HTMLElement | null;
    const field = pair.querySelector('m-scroll-field') as (HTMLElement & ScrollFieldModeHost) | null;
    if (!button || !field || button.dataset.wired) continue;
    button.dataset.wired = 'true';
    wireScrollFieldModeToggle(field, button);
  }
};
