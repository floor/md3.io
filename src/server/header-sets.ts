// Header sets (the owner, 2026-12-24): which pattern each page's header draws, as named sets, so the site can switch
// between them and, later, each visitor choose one in the settings. A set is data (src/server/header-sets/): patterns
// by path and by a header's place on the site, from any family, over a base set for whatever it does not name.
import { layers } from './header-sets/layers';
import { sixties } from './header-sets/sixties';
import { m3 } from './header-sets/m3';

/**
 * Where a header sits: home's hero, a text page with a headline, a page, an overview, a catalog of components, a
 * component's stage, a post.
 */
export const HEADER_PLACES = ['home', 'feature', 'page', 'overview', 'catalog', 'stage', 'post'] as const;
export type HeaderPlace = typeof HEADER_PLACES[number];
/** A pattern as its tile's data attributes: its kind (shape) and its settings (palette, scale, colors…). */
export type HeaderPattern = Readonly<Record<string, string>>;

export type HeaderSet = {
  readonly id: string;
  readonly name: string;
  /** Patterns by path: the page itself (a path ending in `$`), or every page under it. */
  readonly paths?: Readonly<Record<string, HeaderPattern>>;
  /** Patterns by place, for a page no path names. */
  readonly places?: Partial<Readonly<Record<HeaderPlace, HeaderPattern>>>;
  /** What every header draws that neither names. A set with no base must have one. */
  readonly fallback?: HeaderPattern;
  /** The set it draws from for whatever it does not name itself. */
  readonly base?: string;
  /** Settings for each of its own patterns (a pattern's own win), not for its base's. */
  readonly look?: HeaderPattern;
};

/** The sets, in the order a menu lists them. */
export const HEADER_SETS: readonly HeaderSet[] = [layers, sixties, m3];
/** The site's set: every page draws it unless another is asked for. Layers again (the owner, 2026-12-24); Sixties
 * and M3 Design stay, by ?headers=. */
export const DEFAULT_HEADER_SET = 'layers';

const byId = new Map(HEADER_SETS.map(set => [set.id, set]));
// Each set's paths, longest first, so the most precise one wins: worked out once.
const pathsOf = new Map(HEADER_SETS.map(set => [set.id, Object.entries(set.paths ?? {})
  .map(([key, pattern]) => ({ path: key.replace(/\$$/, ''), exact: key.endsWith('$'), pattern }))
  .sort((a, b) => b.path.length - a.path.length || Number(b.exact) - Number(a.exact))]));

/** The set by its id, or the site's. */
export const headerSet = (id: string | null | undefined): HeaderSet => byId.get(id ?? '') ?? byId.get(DEFAULT_HEADER_SET)!;

/** The pattern a header draws in a set: by its page's path, then its place, then the set's base, then its fallback. */
export function headerPattern(set: HeaderSet, path: string, place: HeaderPlace): HeaderPattern {
  const own = pathsOf.get(set.id)?.find(entry => entry.exact ? path === entry.path : path.startsWith(entry.path))?.pattern
    ?? set.places?.[place];
  if (own) return { ...set.look, ...own };
  const base = set.base ? byId.get(set.base) : undefined;
  if (base) return headerPattern(base, path, place);
  return { ...set.look, ...set.fallback };
}

// An attribute's value, escaped (here, not content.ts's, which loads the highlighter with it).
const attribute = (value: string) => value.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** A pattern as the attributes of its tile's opening tag. */
export const headerAttributes = (pattern: HeaderPattern): string =>
  Object.entries(pattern).map(([name, value]) => ` data-${name}="${attribute(value)}"`).join('');
