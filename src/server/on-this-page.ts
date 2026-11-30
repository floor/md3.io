/** One contents list for component tabs, add-ons and documents. */
export type ContentsItem = { id: string; title: string; level?: number };
type FrameworkContents = { framework: string; items: ContentsItem[] };
const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export function renderOnThisPage({ path, title, toc, tocs, component }: {
  path: string; title: string; toc?: ContentsItem[]; tocs?: FrameworkContents[] | null; component: boolean;
}): string {
  if (!toc) return '';
  const tab = /\/(develop|accessibility|specs)\/$/.exec(path)?.[1];
  const name = component ? tab ? tab[0]!.toUpperCase() + tab.slice(1) : 'Overview' : title;
  const items = toc.filter((item, index) => item.id !== 'page-content-top' && !(index === 0 && item.title === name));
  // A framework-specific guide contributes only its own sections, never all six at once.
  if (!items.length && !(tocs ?? []).some(guide => guide.items.length)) return '';
  const link = (item: ContentsItem) => `<a href="#${escape(item.id)}"${item.level && item.level > 2 ? ` class="doc-toc__sub doc-toc__sub--${item.level}"` : ''}>${escape(item.title)}</a>`;
  return `<aside class="doc-toc${component ? ' component-overview__toc' : ''}" aria-label="On this page"><h2 class="ui-title">ON THIS PAGE</h2>`
    + `<a href="${escape(path)}" data-page-top aria-current="location">${escape(name)}</a>` + items.map(link).join('')
    + (tocs ?? []).map(guide => `<div class="doc-toc__framework" data-for-framework="${escape(guide.framework)}">${guide.items.map(link).join('')}</div>`).join('') + '</aside>';
}
