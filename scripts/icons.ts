// Fetch the official Material Symbols used by the examples into icons/.
// `bun run icons` after adding a name below; the SVGs are committed, so the site never
// fetches at build time. Source: the Google Fonts icon CDN (Apache 2.0), the same files
// fonts.google.com/icons downloads.
import { mkdir, readdir, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';

// Symbol names exactly as fonts.google.com/icons spells them.
const names = [
  'account_circle',
  // The Buttons scenes on the components overview.
  'accessibility_new',
  'language',
  'settings',
  'add',
  'bookmark',
  'check',
  'check_box_outline_blank',
  'play_arrow',
  'pause_circle',
  'more_vert',
  'notifications',
  'expand_more',
  // The Specs token table's open/close-all button.
  'unfold_more',
  'unfold_less',
  // The Specs token table's measured-only button (Material Symbols has no "measure"; straighten is its ruler).
  'straighten',
  // The scroll field's switch to keyboard input (m3.material.io/components/scroll-fields/guidelines, read 2026-12-17).
  'keyboard',
  // A text field's clear button: the round cancel symbol (the owner, 2026-12-18).
  'cancel',
  // The Specs token tables' Kind column: one symbol per kind (the owner, 2026-12-08).
  'animation',
  'opacity',
  'more_horiz',
  'rounded_corner',
  'space_bar',
  'text_fields',
  // The Specs tab and rail entry: m3.material.io's Specs tab uses style (https://m3.material.io/components/buttons/specs, read 2026-12-06).
  'style',
  'remove',
  'format_bold',
  'format_indent_increase',
  'format_line_spacing',
  'table',
  'border_style',
  'format_paint',
  'format_clear',
  'skip_previous',
  // Added by hand before they were listed here; a run deletes what is not listed.
  'bluetooth',
  'code',
  'link',
  'podcasts',
  'stars',
  'wifi',
  'close',
  // The apps that load again (src/server/wait-screens.ts).
  'refresh',
  'download',
  'edit',
  'favorite',
  'format_bold',
  'format_italic',
  'format_underlined',
  'inbox',
  'menu',
  'send',
  'volume_off',
  'volume_up',
  // The carousel remote control (the catalog's playground).
  'chevron_left',
  'chevron_right',
  'first_page',
  'last_page',
  // The carousel playgrounds' loop button.
  'loop',
  // Devices.
  'desktop_windows',
  'screen_rotation',
  'smartphone',
  'tablet',
  // The Themes app's bar (src/client/theme-app/).
  'brightness_5',
  'brightness_6',
  'brightness_7',
  'content_copy',
  'image',
  'share',
  // The text field's playground (src/shared/content/text-field.ts).
  'error',
  'mail',
  'search',
  'visibility',
  'visibility_off',
  // The chips playground's named sets (src/shared/content/chips.ts).
  'add_a_photo',
  'restaurant',
  // The segmented button's travel app: its bars, its rooms and its sights.
  'local_bar',
  'hotel',
  'account_balance',
  'church',
  'museum',
  'park',
  // The toolbar playground's action sets (src/shared/content/toolbar.ts).
  'archive',
  'arrow_back',
  'arrow_forward',
  // A phone's settings, in the lists' header.
  'battery_full',
  // A song kept and downloaded, in the lists' rows.
  'download_done',
  'storage',
  'call',
  'call_end',
  'delete',
  'format_color_fill',
  'format_color_text',
  'front_hand',
  'mark_email_unread',
  'mic',
  'redo',
  'snooze',
  'star',
  'tab',
  'undo',
  'videocam_off',
  // The navigation playground's named sets (rail, drawer, tabs, menu).
  'alarm',
  'bar_chart',
  'bedtime',
  'content_cut',
  'content_paste',
  'explore',
  'flight',
  'folder',
  'folder_open',
  'hourglass_bottom',
  'luggage',
  'music_note',
  'open_in_new',
  'outbox',
  'photo_library',
  'save',
  'schedule',
  'timer',
  'videocam',
  // The navigation bar's figures (src/shared/content/navigation-bar.ts).
  'chat_bubble',
  'groups',
  'home',
  'video_camera_front',
  // The bottom sheet playground's named sets (src/shared/content/bottom-sheet.ts).
  'album',
  'cloud',
  'near_me',
  'pause',
  'person_search',
  'playlist_add',
  'playlist_play',
  'skip_next',
  // The actions playground (icon button, split button, extended FAB, FAB menu).
  'arrow_upward',
  'calendar_today',
  'chat',
  'folder_shared',
  'forest',
  'landscape',
  'library_music',
  'person',
  'pets',
  'play_circle',
  'radio',
  'shopping_cart',
  'payments',
  'stop',
  // The tooltip's present-now scenario (src/shared/content/tooltip.ts).
  'present_to_all',
  // The Files drawer (src/shared/content/navigation-drawer.ts): A in a square, and a page of lines.
  'font_download',
  'article',
  // A checkbox and a brush, for note-taking actions.
  'check_box',
  'brush',
  // The site header's Themes and mode buttons (src/server/shells/base.eta).
  'palette',
  'tune',
  'light_mode',
  'dark_mode',
  // The site's links to a related page (component heading, doc toolbar, Colour Lab): ↗ as an icon.
  'arrow_outward',
  // The search dialog's key hints (src/server/shells/search.eta): ↓ and ↵ as icons.
  'arrow_downward',
  'keyboard_return',
  // A mail app's figures: reply on a message, the Drafts destination.
  'reply',
  'drafts',
  // The bottom sheet's open button, to expand it full.
  'keyboard_double_arrow_up',
  // The home hero's releases: Latest and Next.
  'verified',
  'science',
  'apps',
  'add_circle',
  // The rail's Core entry, a cube (the owner, 2026-12-22).
  'deployed_code',
  // A pattern playground's controls (src/server/patterns.ts): kind, scale, a new seed and the layers' settings.
  'category',
  'zoom_in',
  // The device stage's camera (src/client/device-stage): zoom out and fit the device.
  'zoom_out',
  'fit_screen',
  'casino',
  'waves',
  'scatter_plot',
  'height',
  'gradient',
  'grain',
];
// Rounded, weight 400, grade 0, optical size 24: the Google Fonts defaults for the
// Rounded style. Each symbol comes outlined (`name.svg`) and filled (`name-fill.svg`),
// the second for selected states.
const style = 'materialsymbolsrounded';
const variants = { '': 'default', '-fill': 'fill1' } as const;

const outdir = resolve(import.meta.dir, '../icons');
await mkdir(outdir, { recursive: true });

// The CDN serves `<svg xmlns height width viewBox>`; give every icon the same root so it
// takes the text colour and stays out of the accessibility tree.
const normalize = (svg: string) => svg.trim().replace(/^<svg[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">');

const wanted = new Set<string>();
await Promise.all(names.flatMap(name => Object.entries(variants).map(async ([suffix, variant]) => {
  const url = `https://fonts.gstatic.com/s/i/short-term/release/${style}/${name}/${variant}/24px.svg`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${name} (${variant}): ${response.status} from ${url}`);
  const file = `${name}${suffix}.svg`;
  wanted.add(file);
  await Bun.write(resolve(outdir, file), normalize(await response.text()) + '\n');
})));

for (const file of await readdir(outdir)) {
  if (file.endsWith('.svg') && !wanted.has(file)) await unlink(resolve(outdir, file));
}
console.log(`Fetched ${wanted.size} Material Symbols into icons/.`);
