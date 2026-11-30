// A figure with a real button that opens the real overlay, over the page (component-properties.ts, `opener`): an
// Accessibility page's overlay, which its Overview keeps open in place. Each kind is its own module.
const kinds: Record<string, () => Promise<{ define: (host: HTMLElement) => void }>> = {
  dialog: () => import('./openers/dialog'),
  datepicker: () => import('./openers/datepicker'),
  timepicker: () => import('./openers/timepicker'),
  snackbar: () => import('./openers/snackbar'),
  'bottom-sheet': () => import('./openers/bottom-sheet'),
  'side-sheet': () => import('./openers/side-sheet'),
  menu: () => import('./openers/menu'),
};

export async function opener(visual: Element): Promise<void> {
  for (const host of visual.querySelectorAll<HTMLElement>('[data-opener]')) {
    (await kinds[host.dataset.opener!]!()).define(host);
  }
}
