// The drawings an example shows inside an element of its own (the owner, 2026-12-29: "treat the map like the icons"): the
// examples' code imports each from its file (`import romeMap from './rome-map.svg?raw'`) and sets it as the element's
// content, as it does an icon's (icon-code.ts), in place of its paths. The files are ours to give: assets/playground.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { symbols } from '../shared/icons';
import type { IconNamer } from '../shared/icon-code';
import type { Element, Node } from './authored-html';

const read = (file: string) => readFileSync(resolve(import.meta.dir, `../../assets/playground/${file}.svg`), 'utf8').trim().replace(/>\s+</g, '><');
export const DRAWINGS = { 'rome-map': read('rome-map'), 'map-pin': read('map-pin'), 'rome-walk': read('rome-walk') } as const;

// A drawing is known by its paths, however its markup is written.
const known = new Map<string, { svg: string; file?: string }>();
const pathsIn = (svg: string) => [...svg.matchAll(/\sd="([^"]*)"/g)].map(match => match[1]!).join('|');
for (const svg of Object.values(symbols)) if (!known.has(pathsIn(svg))) known.set(pathsIn(svg), { svg });
for (const [file, svg] of Object.entries(DRAWINGS)) known.set(pathsIn(svg), { svg, file });

const isElement = (node: Node): node is Element => typeof node !== 'string';
const paths = (element: Element): string[] => [...element.attrs.filter(([name]) => name === 'd').map(([, value]) => value!), ...element.children.filter(isElement).flatMap(paths)];

/** The code for what a plain element holds when that is drawings only (`mapPin + restaurantIcon`), each named by its import. */
export function drawingsIn(element: Element, icons: IconNamer): string | null {
  if (element.tag.startsWith('m-') || element.tag === 'svg' || !element.children.length) return null;
  const drawings = element.children.map(child => isElement(child) && child.tag === 'svg' ? known.get(paths(child).join('|')) : undefined);
  return drawings.every(drawing => drawing !== undefined) ? drawings.map(({ svg, file }) => icons.name(svg, 'icon', file)).join(' + ') : null;
}
