import { accordionComponent } from './content/accordion';
import { colorpickerComponent } from './content/colorpicker';
import { formComponent } from './content/form';
import { skeletonComponent } from './content/skeleton';
import { stepperComponent } from './content/stepper';
import { avatarComponent } from './content/avatar';
import { virtualListComponent } from './content/virtual-list';
import { isOptionalAddonAvailable } from './addon-availability';

const allAddons = {
  accordion: accordionComponent,
  avatar: avatarComponent,
  colorpicker: colorpickerComponent,
  form: formComponent,
  skeleton: skeletonComponent,
  stepper: stepperComponent,
  'virtual-list': virtualListComponent,
};

export type AddonSlug = keyof typeof allAddons;
export const allAddonSlugs = Object.keys(allAddons) as AddonSlug[];

/** Installed add-ons: optional ones are present only when the installed material-addons provides them. */
export const addons = Object.fromEntries(
  Object.entries(allAddons).filter(([slug]) => isOptionalAddonAvailable(slug)),
) as typeof allAddons;

export { addonsPublic, isAddonPath, isListedAddon, isUnlistedAddonPath } from './visibility';
import { isListedAddon } from './visibility';

export const addonSlugs = Object.keys(addons) as AddonSlug[];
/**
 * Add-ons material removed: their addresses answer 301 to the Add-ons overview, and the site never imports them again.
 * Autocomplete left material-addons on 2026-11-27 (119c7a6, "remove the component"); the owner, 2026-12-20: "it has been
 * moved (or will be) in the material library". Expansion panel: the owner, 2026-12-20, through material: add-ons drops
 * it and the Accordion replaces it.
 */
export const retiredAddons: ReadonlySet<string> = new Set(['autocomplete', 'expansion-panel']);
export const isAddon = (slug: string): slug is AddonSlug => Object.hasOwn(addons, slug);
export const playgroundHref = (slug: string): string => `/${isAddon(slug) ? 'addons' : 'components'}/${slug}/`;
/** The page with the playground itself: a component's or an add-on's Playground tab. */
/**
 * Listed add-ons whose page is not built yet: a card on the overview, marked Coming soon, with no link (the owner,
 * 2026-12-20: "add the cards for Virtual list and Accordion"). One leaves this list once it is registered above.
 * Summaries from material-addons main d86f28bc9, src/components/<slug>/README.md.
 */
const upcoming: Record<string, { name: string; summary: string }> = {
  accordion: { name: 'Accordion', summary: 'Group related sections, each opened from its header.' },
  'virtual-list': { name: 'Virtual list', summary: 'Scroll through thousands of rows; only the rows in view are drawn.' },
};
export const upcomingAddons = Object.entries(upcoming).filter(([slug]) => isListedAddon(slug) && !isAddon(slug)).map(([slug, addon]) => ({ slug, ...addon }));
export const componentPlaygroundHref = (slug: string): string => `${playgroundHref(slug)}playground/`;
