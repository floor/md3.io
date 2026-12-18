// The card has its own tag so the site's section drawer doesn't upgrade it early.
import 'material/elements/css/drawer';
import 'material/elements/css/icon-button';
import 'material/elements/css/tooltip';
import { defineDrawer, defineIconButton, defineTooltip } from 'material/elements';

export const define = (): void => { defineDrawer({ prefix: 'md3-catalog' }); };
export const defineSiteDrawer = (): void => { defineDrawer(); defineIconButton(); defineTooltip(); };
