import { accordionComponent } from './content/accordion';
import { autocompleteComponent } from './content/autocomplete';
import { colorpickerComponent } from './content/colorpicker';
import { expansionPanelComponent } from './content/expansion-panel';
import { formComponent } from './content/form';
import { skeletonComponent } from './content/skeleton';
import { stepperComponent } from './content/stepper';
import { avatarComponent } from './content/avatar';
import { isOptionalAddonAvailable } from './addon-availability';

const allAddons = {
  accordion: accordionComponent,
  autocomplete: autocompleteComponent,
  avatar: avatarComponent,
  colorpicker: colorpickerComponent,
  'expansion-panel': expansionPanelComponent,
  form: formComponent,
  skeleton: skeletonComponent,
  stepper: stepperComponent,
};

export type AddonSlug = keyof typeof allAddons;
export const allAddonSlugs = Object.keys(allAddons) as AddonSlug[];

/** Installed add-ons: optional ones are present only when the installed material-addons provides them. */
export const addons = Object.fromEntries(
  Object.entries(allAddons).filter(([slug]) => isOptionalAddonAvailable(slug)),
) as typeof allAddons;

export { addonsPublic, isAddonPath } from './visibility';

export const addonSlugs = Object.keys(addons) as AddonSlug[];
export const isAddon = (slug: string): slug is AddonSlug => Object.hasOwn(addons, slug);
export const playgroundHref = (slug: string): string => `/${isAddon(slug) ? 'addons' : 'components'}/${slug}/`;
/** The page with the playground itself: a component's or an add-on's Playground tab. */
export const componentPlaygroundHref = (slug: string): string => `${playgroundHref(slug)}playground/`;
