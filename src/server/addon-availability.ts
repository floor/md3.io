// Whether the installed material-addons provides a part the site only serves
// when it exists: Virtual list is on material-addons' main branch but not in
// the published 3.2.0 the site pins, so its page, card and listings follow
// what resolves at server start, never a broken import.
import { resolve } from 'node:path';

const root = resolve(import.meta.dir, '../..');

const resolved = new Map<string, boolean>();
/** Resolved once, at server start: does an add-ons subpath resolve? Reusable by any add-on. */
export const addonSubpathAvailable = (subpath: string): boolean => {
  let available = resolved.get(subpath);
  if (available === undefined) {
    try {
      Bun.resolveSync(`material-addons/${subpath}`, root);
      available = true;
    } catch {
      available = false;
    }
    resolved.set(subpath, available);
  }
  return available;
};

/** Does `material-addons/virtual-list` resolve in the installed package? */
export const virtualListAvailable = (): boolean => addonSubpathAvailable('virtual-list');

/** An add-on the installed package provides; every other add-on always resolves. */
export const addonAvailable = (slug: string): boolean => slug !== 'virtual-list' || virtualListAvailable();
