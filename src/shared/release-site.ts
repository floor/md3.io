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

/** The same page on the stable site. A component Specs tab, which stable does not offer, opens that component's Overview. */
export function stableSwitchUrl(current: string): string {
  const source = new URL(current);
  const specs = /^\/components\/([a-z-]+)\/specs\/$/.exec(source.pathname);
  if (specs) source.pathname = `/components/${specs[1]}/`;
  return releaseSiteUrl('latest', source.href);
}
