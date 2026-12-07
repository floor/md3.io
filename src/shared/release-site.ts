/** Preserve the reader's location while moving to the selected release's site. */
export function releaseSiteUrl(release: 'latest' | 'next', current: string): string {
  const destination = new URL(current);
  destination.protocol = 'https:';
  destination.hostname = release === 'next' ? 'next.md3.io' : 'md3.io';
  destination.port = '';
  return destination.href;
}
