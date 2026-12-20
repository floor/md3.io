// Whether the installed material-addons provides a part the site only serves
// when it exists: Virtual list is on material-addons' main branch but not in
// the published 3.2.0 the site pins, so its page, card and listings follow
// what resolves at server start, never a broken import.
import { resolve } from 'node:path';

const root = resolve(import.meta.dir, '../..');

let virtualList: boolean | undefined;
/** Resolved once, at server start: does `material-addons/virtual-list` resolve? */
export const virtualListAvailable = (): boolean => {
  if (virtualList === undefined) {
    try {
      Bun.resolveSync('material-addons/virtual-list', root);
      virtualList = true;
    } catch {
      virtualList = false;
    }
  }
  return virtualList;
};

/** An add-on the installed package provides; every other add-on always resolves. */
export const addonAvailable = (slug: string): boolean => slug !== 'virtual-list' || virtualListAvailable();
