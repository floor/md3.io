import { releaseSiteUrl, stableSwitchUrl } from '../../shared/release-site';

// The toolbar is server-rendered, and client navigation leaves the element in place.
// The current site stays selected; the other opens the same page on its site.
document.getElementById('release-toolbar')?.addEventListener('click', event => {
  const button = event.target instanceof Element ? event.target.closest('[data-release]') : null;
  if (!button) return;
  if (button.hasAttribute('data-current')) { event.stopPropagation(); return; }
  const release = button.getAttribute('data-release');
  if (release !== 'latest' && release !== 'next') return;
  location.assign(release === 'latest' ? stableSwitchUrl(location.href) : releaseSiteUrl(release, location.href));
}, true);
