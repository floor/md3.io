// How each component of a scene is made by its factory. An attribute's option is material's own word for it (its element's
// definition), so an option renamed there is renamed here; a recipe adds what an element does with its children and its slots.
import { COLLECTIONS } from './collections';
import { CONTAINERS } from './containers';
import { CONTROLS } from './controls';
import type { Recipe } from './shared';

export { listItem } from './collections';
export { attr, camel, isElement, NoFactoryYet, passedOn, type Maker, type Recipe } from './shared';
export const RECIPES: Record<string, Recipe> = { ...CONTAINERS, ...COLLECTIONS, ...CONTROLS };
/** What a component declares by its children, and makes itself. */
export const DECLARED = /^m-(.+-item|chip|tab|radio|segment|select-option|search-suggestion)$/;
