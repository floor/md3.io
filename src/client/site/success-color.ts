// A "success" green for the specs pages' status dots (2026-11-27). M3 has no
// green role, so it is an M3 custom colour: a green harmonized to the theme (material-color-utilities' Blend.harmonize,
// towards the primary, which carries the seed's hue), then its tonal palette's colour, on-colour, container and
// on-container tones, as M3's custom colours take them: light 40, 100, 90, 10; dark 80, 20, 30, 90. It follows the
// theme: the page's theme or mode changes, the roles are computed again. specs.css gives a fixed green until then.
import { Blend, Hct, TonalPalette, argbFromHex, hexFromArgb } from '@material/material-color-utilities';
import type { PageLifecycle } from '../page-lifecycle';

const GREEN = argbFromHex('#1b873f');
const parse = (value: string): number | null => {
  const hex = value.trim();
  if (/^#[0-9a-f]{6}$/i.test(hex)) return argbFromHex(hex);
  const rgb = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(hex);
  return rgb ? (0xff000000 | (Number(rgb[1]) << 16) | (Number(rgb[2]) << 8) | Number(rgb[3])) >>> 0 : null;
};

/** Sets --md3-success, --md3-on-success, --md3-success-container and --md3-on-success-container on the root. */
export function mountSuccessColor(life: PageLifecycle): void {
  const root = document.documentElement;
  let last = '';
  const apply = () => {
    const style = getComputedStyle(root);
    const primary = parse(style.getPropertyValue('--mtrl-sys-color-primary'));
    const surface = parse(style.getPropertyValue('--mtrl-sys-color-surface'));
    if (primary === null || surface === null) return;
    const dark = Hct.fromInt(surface).tone < 50;
    const key = `${primary}:${dark}`;
    if (key === last) return;
    last = key;
    const palette = TonalPalette.fromInt(Blend.harmonize(GREEN, primary));
    const [color, on, container, onContainer] = dark ? [80, 20, 30, 90] : [40, 100, 90, 10];
    root.style.setProperty('--md3-success', hexFromArgb(palette.tone(color)));
    root.style.setProperty('--md3-on-success', hexFromArgb(palette.tone(on)));
    root.style.setProperty('--md3-success-container', hexFromArgb(palette.tone(container)));
    root.style.setProperty('--md3-on-success-container', hexFromArgb(palette.tone(onContainer)));
  };
  // The styles are read in the next frame, when the page's start is over: read at once, they made the browser lay the
  // page out in the middle of it. A theme or mode change touches the root's attributes or the head's theme sheets.
  let frame = 0;
  const applySoon = () => { frame ||= requestAnimationFrame(() => { frame = 0; apply(); observer.takeRecords(); }); };
  const observer = new MutationObserver(applySoon);
  applySoon();
  observer.observe(root, { attributes: true });
  observer.observe(document.head, { childList: true, subtree: true, characterData: true });
  life.events(matchMedia('(prefers-color-scheme: dark)'))?.addEventListener('change', applySoon);
  life.add(() => { observer.disconnect(); cancelAnimationFrame(frame); });
}
