/** Preserve the reader's location while moving to the selected release's site.
 *  On localhost the switch stays on this machine: stable is port 4300, preview is 4301. */
export function releaseSiteUrl(release: 'latest' | 'next', current: string): string {
  const destination = new URL(current);
  if (destination.hostname === 'localhost' || destination.hostname === '127.0.0.1') {
    destination.port = release === 'next' ? '4301' : '4300';
    return destination.href;
  }
  destination.protocol = 'https:';
  destination.hostname = release === 'next' ? 'next.md3.io' : 'md3.io';
  destination.port = '';
  return destination.href;
}

/** The same page on the stable site; a component's Specs tab is there too (the owner, 2026-12-11). */
export function stableSwitchUrl(current: string): string {
  return releaseSiteUrl('latest', current);
}
