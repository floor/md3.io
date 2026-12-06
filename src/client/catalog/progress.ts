// The progress card: <m-progress>.
import 'material/elements/css/progress';
import { defineProgress } from 'material/elements';

/** The page header's upload runs, as an upload does: in uneven steps, then again. Cancel starts it over. */
function upload(scene: HTMLElement, progress: HTMLElement & { value: number }): () => void {
  let value = Number(progress.getAttribute('value')) || 0;
  let timer = 0;
  const set = (to: number) => { value = to; progress.value = to; };
  const step = () => {
    let wait = 250 + Math.random() * 500;
    if (!document.hidden) {
      if (value >= 100) { set(0); wait = 900; }
      else { set(Math.min(100, value + 1 + Math.round(Math.random() * 5))); if (value === 100) wait = 1800; }
    }
    timer = window.setTimeout(step, wait);
  };
  const cancel = (event: Event) => {
    const button = (event.target as Element).closest('m-button');
    if (button?.textContent?.trim() !== 'Cancel') return;
    clearTimeout(timer);
    set(0);
    timer = window.setTimeout(step, 1200);
  };
  scene.addEventListener('click', cancel);
  timer = window.setTimeout(step, 900);
  return () => { clearTimeout(timer); scene.removeEventListener('click', cancel); };
}

export const define = (visual?: Element): void | (() => void) => {
  defineProgress();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  const progress = visual?.closest('.component-hero__scene') ? visual.querySelector<HTMLElement & { value: number }>('m-progress') : null;
  // With the system's reduced motion it stays where its code puts it.
  if (progress && !matchMedia('(prefers-reduced-motion: reduce)').matches) return upload(visual as HTMLElement, progress);
};
