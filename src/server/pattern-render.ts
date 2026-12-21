// A page's header tile drawn on the server (the owner, 2026-12-19): a <div class="mtrl-pattern" data-…> gets its
// drawing as its first child, an SVG, so the pattern is there at first paint, before any script. Its colours are the
// theme's CSS variables: the theme and the mode recolour it with no script. Left as they are: a tile that already
// holds its drawing, a 3D one (WebGL), and a gallery's tiles (pattern-art), which the browser draws on canvases, as
// a page of 145 vector drawings was slow to render (the owner, 2026-12-19).
import { patternSvg } from '../client/styles/pattern-svg';

/** The size the server draws a page header's tile at; the SVG covers its tile, cut at the sides it overflows. */
export const HEADER_SIZE = [468, 360] as const;

const TILE = /<div\b([^>]*\bclass="mtrl-pattern(?:\s[^"]*)?"[^>]*)>(?!<svg)/g;
const ATTRIBUTE = /\bdata-([a-z][a-z0-9-]*)="([^"]*)"/g;
const unescape = (value: string) => value.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** A tile's attributes, from its opening tag. */
export const tileAttributes = (tag: string): Record<string, string> =>
  Object.fromEntries([...tag.matchAll(ATTRIBUTE)].map(([, name, value]) => [name!, unescape(value!)]));

/** The page with its pattern tiles drawn. */
export function drawPatterns(html: string, [width, height]: readonly [number, number] = HEADER_SIZE): string {
  if (!html.includes('class="mtrl-pattern')) return html;
  return html.replace(TILE, (open, attributes: string) => {
    if (/\bclass="[^"]*\bpattern-art\b/.test(attributes)) return open;
    const data = tileAttributes(attributes);
    const svg = patternSvg(name => data[name], width, height);
    return svg ? open + svg : open;
  });
}
