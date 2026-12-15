import { sortHeaderComponent } from './content/sort-header';
import { durationPickerComponent } from './content/duration-picker';
import { dateTimePickerComponent } from './content/date-time-picker';
import { dateTimeRangeComponent } from './content/date-time-range';
import { timeTextComponent } from './content/time-text';
import { colorpickerComponent } from './content/colorpicker';
import { eventCalendarComponent } from './content/event-calendar';
import { expansionPanelComponent } from './content/expansion-panel';
import { formComponent } from './content/form';
import { imageListComponent } from './content/image-list';
import { linkComponent } from './content/link';
import { longListComponent } from './content/long-list';
import { scrimComponent } from './content/scrim';
import { scrollAreaComponent } from './content/scroll-area';
import { skeletonComponent } from './content/skeleton';
import { stepperComponent } from './content/stepper';
import { avatarComponent } from './content/avatar';

import { previewCardComponent } from './content/preview-card';

import { pageIndicatorComponent } from './content/page-indicator';

import { transferListComponent } from './content/transfer-list';

import { avatarGroupComponent } from './content/avatar-group';

export const addons = {
  'sort-header': sortHeaderComponent,
  'preview-card': previewCardComponent,
  'page-indicator': pageIndicatorComponent,
  'transfer-list': transferListComponent,
  'avatar-group': avatarGroupComponent,
  'duration-picker': durationPickerComponent,
  'date-time-picker': dateTimePickerComponent,
  'date-time-range': dateTimeRangeComponent,
  'time-text': timeTextComponent,
  avatar: avatarComponent,
  colorpicker: colorpickerComponent,
  'event-calendar': eventCalendarComponent,
  'expansion-panel': expansionPanelComponent,
  form: formComponent,
  'image-list': imageListComponent,
  link: linkComponent,
  'long-list': longListComponent,
  scrim: scrimComponent,
  'scroll-area': scrollAreaComponent,
  skeleton: skeletonComponent,
  stepper: stepperComponent,
};

export { addonsPublic, isAddonPath } from './visibility';

export type AddonSlug = keyof typeof addons;
export const addonSlugs = Object.keys(addons) as AddonSlug[];
export const isAddon = (slug: string): slug is AddonSlug => Object.hasOwn(addons, slug);
export const playgroundHref = (slug: string): string => `/${isAddon(slug) ? 'addons' : 'components'}/${slug}/`;
/** The page with the playground itself: a component's or an add-on's Playground tab. */
export const componentPlaygroundHref = (slug: string): string => `${playgroundHref(slug)}playground/`;

/** Actual public APIs in material-addons main (26a0c40). Its wildcard exports do not
 * identify which adapter symbols exist, so keep this list explicit and test it
 * against the installed package's exports and built entry points. */
export type AddonFramework = 'vanilla' | 'html' | 'react' | 'vue' | 'svelte' | 'solid';
const factoryOnly = ['vanilla'] as const;
const elementOnly = ['vanilla', 'html'] as const;
const adapters = ['vanilla', 'html', 'react', 'vue', 'svelte', 'solid'] as const;
export const addonFrameworks: Record<AddonSlug, readonly AddonFramework[]> = {
  'sort-header': factoryOnly,
  avatar: adapters,
  colorpicker: factoryOnly,
  'event-calendar': elementOnly,
  'expansion-panel': adapters,
  form: factoryOnly,
  skeleton: adapters,
  stepper: adapters,
  'image-list': elementOnly,
  link: factoryOnly,
  'preview-card': factoryOnly,
  scrim: factoryOnly,
  'scroll-area': factoryOnly,
  'avatar-group': factoryOnly,
  'long-list': elementOnly,
  'page-indicator': factoryOnly,
  'transfer-list': elementOnly,
  'time-text': elementOnly,
  'date-time-picker': factoryOnly,
  'date-time-range': factoryOnly,
  'duration-picker': factoryOnly,
};

/** Material's existing components keep their framework set. Add-ons advertise
 * only APIs the package ships; a factory is always available. */
export function supportsFramework(slug: string, framework: string, hasElement = true): boolean {
  if (framework === 'vanilla') return true;
  if (!hasElement) return false;
  return !isAddon(slug) || addonFrameworks[slug].some(id => id === framework);
}
