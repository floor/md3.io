// A figure with a real button that opens the real overlay, over the page (component-properties.ts, `opener`): an
// Accessibility page's dialog or sheet, which its Overview keeps open in place. Each kind is its own module.
const kinds: Record<string, () => Promise<{ define: () => void }>> = {
  dialog: () => import('./openers/dialog'),
  datepicker: () => import('./openers/datepicker'),
  timepicker: () => import('./openers/timepicker'),
  'bottom-sheet': () => import('./openers/bottom-sheet'),
  'side-sheet': () => import('./openers/side-sheet'),
};

export async function opener(visual: Element): Promise<void> {
  const host = visual.querySelector<HTMLElement>('[data-opener]');
  if (host) (await kinds[host.dataset.opener!]!()).define();
}
