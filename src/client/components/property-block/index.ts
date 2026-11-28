/**
 * @module PropertyBlock
 *
 * One value of a component's property, in a block of its own on the component's Overview (the owner,
 * 2026-11-28): the live component, and icon buttons that show only when the pointer or keyboard focus is in
 * the block: open it again (a component that closes), its code in every framework in its place, and its own
 * light or dark mode. Blocks sit one under the other or side by side. The server renders them (render.ts);
 * createPropertyBlock takes each over in the browser.
 */
import createPropertyBlock from './property-block';
export { createPropertyBlock, createPropertyBlock as default };
export { PROPERTY_BLOCK_CLASSES, SURFACE_EVENTS, type SurfaceState } from './constants';
export type { PropertyBlockConfig } from './config';
export type { BlockMode, PropertyBlockComponent, PropertyBlockEvents } from './types';
