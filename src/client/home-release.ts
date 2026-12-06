// The home hero's release choice: material's filter chip set, Latest or Preview. The choice is :root[data-release],
// which the head script sets before paint (base.eta): every install block of the site shows that release's command.
import 'material/elements/css/chips';
import { defineChips } from 'material/elements';
import { registerPage } from './page-lifecycle';
registerPage('home-release', (content, life) => {
  defineChips();
  const root = document.documentElement;
  const chips = content.querySelector<HTMLElement & { value: unknown }>('m-chips.hero__release');
  if (!chips) return;
  if (root.dataset.release) chips.value = root.dataset.release;
  life.events(chips).addEventListener('change', event => {
    const value = (event as CustomEvent<{ value?: unknown }>).detail?.value ?? chips.value;
    const release = String(Array.isArray(value) ? value[0] ?? '' : value ?? '');
    if (!release) return;
    root.dataset.release = release;
    try { localStorage.setItem('md3-release', release); } catch { /* Storage may be unavailable. */ }
  });
});
