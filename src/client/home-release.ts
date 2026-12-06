import { releaseSiteUrl } from '../shared/release-site';
// The home hero's release choice: material's filter chip set, Latest or Preview. The choice is :root[data-release],
// Each site selects its own release before paint; choosing the other leaves for that site.
import 'material/elements/css/chips';
import { defineChips } from 'material/elements';
import { registerPage } from './page-lifecycle';
registerPage('home-release', (content, life) => {
  defineChips();
  const root = document.documentElement;
  const chips = content.querySelector<HTMLElement & { value: unknown }>('m-chips.hero__release');
  if (!chips) return;
  const current = chips.dataset.siteRelease === 'next' ? 'next' : 'latest';
  chips.value = current;
  root.dataset.release = current;
  try { localStorage.setItem('md3-release', current); } catch { /* The site choice works without storage. */ }
  life.events(chips).addEventListener('change', event => {
    const value = (event as CustomEvent<{ value?: unknown }>).detail?.value ?? chips.value;
    const release = String(Array.isArray(value) ? value[0] ?? '' : value ?? '');
    if (!release) return;
    chips.value = current;
    if (release !== 'latest' && release !== 'next' || release === current) return;
    location.assign(releaseSiteUrl(release, location.href));
  });
});
