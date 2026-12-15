import { sortHeaderComponent } from './content/sort-header';
import { durationPickerComponent } from './content/duration-picker';
import { dateTimePickerComponent } from './content/date-time-picker';
import { timeTextComponent } from './content/time-text';
import { colorpickerComponent } from './content/colorpicker';
import { expansionPanelComponent } from './content/expansion-panel';
import { formComponent } from './content/form';
import { imageListComponent } from './content/image-list';
import { longListComponent } from './content/long-list';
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
  'time-text': timeTextComponent,
  avatar: avatarComponent,
  colorpicker: colorpickerComponent,
  'expansion-panel': expansionPanelComponent,
  form: formComponent,
  'image-list': imageListComponent,
  'long-list': longListComponent,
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
