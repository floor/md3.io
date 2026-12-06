// Every link that leaves md3.io opens in a new tab (the owner, 2026-12-04), as the footer's and the home page's
// already did: `target="_blank" rel="noopener"`, and words that tell a screen reader so. Applied to each page as it
// is sent (server.ts), so a link from Markdown, data or a template needs nothing of its own.

const SITE = /^https?:\/\/(?:www\.)?md3\.io(?:[/?#:]|$)/i;
const NOTE = '<span class="sr-only"> (opens in a new tab)</span>';

/** A page's `<a>` to another site, given `target="_blank"`, `noopener` and the note, unless it names a target already. */
const newTab = (html: string): string => html.replace(/(<a\b)([^>]*)>([\s\S]*?)<\/a>/gi, (whole, open: string, attributes: string, content: string) => {
  const href = /\shref="([^"]*)"/i.exec(attributes)?.[1];
  if (!href || !/^https?:\/\//i.test(href) || SITE.test(href) || /\starget=/i.test(attributes)) return whole;
  const rel = /\srel="([^"]*)"/i.exec(attributes);
  const withRel = rel
    ? rel[1]!.split(/\s+/).includes('noopener') ? attributes : attributes.replace(rel[0], ` rel="${rel[1]} noopener"`)
    : `${attributes} rel="noopener"`;
  const note = content.includes('opens in a new tab') ? '' : NOTE;
  return `${open}${withRel} target="_blank">${content}${note}</a>`;
});

/** The page with its external links opening in a new tab; scripts, styles and templates' text are left as they are. */
export const externalLinksInNewTab = (page: string): string =>
  page.split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/i).map((part, at) => at % 2 ? part : newTab(part)).join('');
