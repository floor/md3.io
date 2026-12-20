// Calls back when the theme's colours have changed, for art drawn on a canvas (which, unlike the SVG patterns, does
// not follow the CSS variables by itself). A colour, style, contrast or mode change sets the root's attributes at
// once, but its stylesheet may load later: the colours are read again over the next second, and the callback runs
// only when they differ.
const ROLES = ['primary', 'secondary', 'tertiary', 'primary-container', 'secondary-container', 'tertiary-container', 'surface-container'];

export function watchTheme(element: Element, changed: () => void): () => void {
  const signature = () => { const style = getComputedStyle(element); return ROLES.map(role => style.getPropertyValue(`--mtrl-sys-color-${role}`).trim()).join(); };
  let last = signature();
  let timers: number[] = [];
  const check = () => { const now = signature(); if (now !== last) { last = now; changed(); } };
  const soon = () => { for (const timer of timers) clearTimeout(timer); timers = [0, 50, 150, 400, 1000, 2000].map(delay => window.setTimeout(check, delay)); };
  const root = new MutationObserver(soon);
  root.observe(document.documentElement, { attributes: true });
  // A playground block's own light or dark mode (components/playground) sets its theme on the block.
  const block = element.closest('.playground');
  if (block) root.observe(block, { attributes: true, attributeFilter: ['data-theme', 'data-theme-mode', 'data-theme-contrast'] });
  // A theme's sheet arriving or loading.
  const head = new MutationObserver(soon);
  head.observe(document.head, { childList: true });
  document.addEventListener('load', soon, true);
  return () => { root.disconnect(); head.disconnect(); document.removeEventListener('load', soon, true); for (const timer of timers) clearTimeout(timer); };
}
