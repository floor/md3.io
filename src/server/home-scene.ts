// The home page's scene (the owner, 2026-11-28): the Expressive components, live, placed in 3D by the playground's
// three.js renderer (components/playground/renderers/three.ts). Its items are data (data/home-scene.json): each a
// component's catalog visual and where it sits. The server renders them flat: the first paint and the fallback.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderPlaygroundScene } from '../client/components/playground/render';
import { catalogVisual } from './catalog';
import { componentSlugs, type ComponentSlug } from '../shared/components';

interface SceneSpec { label: string; items: { slug: string; at: [number, number, number]; turn?: [number, number, number]; float?: number }[] }

const spec = JSON.parse(readFileSync(resolve(import.meta.dir, '../../data/home-scene.json'), 'utf8')) as SceneSpec;
for (const item of spec.items) if (!(componentSlugs as readonly string[]).includes(item.slug)) throw new Error(`data/home-scene.json: ${item.slug} is not a component`);

export const homeScene = (): string => renderPlaygroundScene({
  label: spec.label, renderer: 'three', class: 'home-scene',
  items: spec.items.map(item => ({ html: catalogVisual(item.slug as ComponentSlug), at: item.at, turn: item.turn, float: item.float })),
});
