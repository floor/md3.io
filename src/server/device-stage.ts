// The device stage's server side (src/shared/device-stage.ts): the stage as first painted, and the documents its
// windows load. A window is a document of its own at the device's size (/frame/<content>/), so its content meets a
// real window: material's components follow its size class, as on a phone, a tablet or a desktop.
import { KINDS, cameraView, deviceAttributes, deviceLabel, deviceOf, deviceSummary, modelFor, placeStage, turns, type Device, type StageConfig } from '../shared/device-stage';
import { symbols } from '../shared/icons';
import { statusBar } from './catalog';
import { scaffoldApp } from './scaffold-screens';
import { serverRender } from './server-render';

const escape = (text: string) => text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** What a window can show: its title, the module that brings it to life (src/client/device-frame.ts) and its markup. */
type FrameContent = { title: string; module: 'scaffold'; markup: (params: URLSearchParams) => string };
/** The content as first painted: its elements drawn on the server (declarative shadow DOM), as a playground's are. */
const drawn = (content: FrameContent, params: URLSearchParams) => serverRender(content.markup(params));
const CONTENTS: Record<string, FrameContent> = {
  // The mail app: list-detail, the bar or the rail as the window's size class says.
  inbox: { title: 'Inbox', module: 'scaffold', markup: () => scaffoldApp('list-detail') },
  // The trip plans: a document and its comments, supporting-pane.
  trips: { title: 'Trip plans', module: 'scaffold', markup: () => scaffoldApp('supporting-pane') },
  // The travel feed.
  feed: { title: 'Places', module: 'scaffold', markup: () => scaffoldApp('feed') },
};
export const frameContent = (name: string): FrameContent | null => (Object.hasOwn(CONTENTS, name) ? CONTENTS[name]! : null);

/** A window's document body: the content in its app root, named for the client that defines its elements. */
export function frameBody(name: string, params: URLSearchParams): string | null {
  const content = frameContent(name);
  return content ? `<main class="device-frame" data-module="${content.module}">${drawn(content, params)}</main>` : null;
}

/** A window's whole document, for a stage with `window: true` (server.ts renders it, with the site's theme sheets). */
export type FrameDocument = (name: string, params: URLSearchParams) => string | null;

/**
 * For the head of a page with stages (server.ts, firstPlace): the placing, defined once. Each stage calls it as its
 * last child, after the controls, so its device is placed by its camera before its first paint: the camera's view
 * (cameraView, as is) from the stage's size, then the transform and the scale's label. The client keeps it from there
 * (src/client/device-stage); a stage that comes with a page swapped in by the site's navigation, whose scripts do
 * not run, is placed by the client.
 */
export const STAGE_PLACE = `<script>window.placeDeviceStage = figure => (${placeStage.toString()})(figure, ${cameraView.toString()})</script>`;
const placeScript = '<script>window.placeDeviceStage?.(document.currentScript.parentElement)</script>';

/** One of material's icon buttons, as the server draws it (serverRender). */
const iconButton = (named: Record<string, string | true>) => `<m-icon-button${attributes(named)}></m-icon-button>`;

/** An element's attributes as written, null left out. */
const attributes = (named: Record<string, string | true | null>) => Object.entries(named)
  .map(([name, value]) => (value === null ? '' : value === true ? ` ${name}` : ` ${name}="${escape(value)}"`)).join('');

/** The controls, drawn on the server, extra small for a mouse (the owner, 2026-12-24); the client makes them small on a
 * touch screen, where 32 px is under a finger's 48. The kinds, material's connected button group with the chosen one
 * selected (M3's control for one choice among a few); the model, a button that opens material's dense menu of the
 * kind's models (the client's); its size and window size class; the turn; then the camera's zoom, its scale
 * (placeStage writes it) and Fit. Only what its devices can use: no model nor size with no device alone, no turn
 * without a phone or a tablet. */
const controls = (config: StageConfig, device: Device) => {
  const models = config.devices.some(kind => kind !== 'none'), turnable = config.devices.some(turns);
  return serverRender('<div class="device-stage__controls">'
  + (config.devices.length > 1 || models || turnable ? '<div class="device-stage__choice">' : '')
  + (config.devices.length > 1 ? `<m-button-group class="device-stage__devices" kind="connected" selection="single" required size="xs" variant="tonal" value="${config.device}" aria-label="Device">`
    + config.devices.map(id => `<m-button-group-item value="${id}" icon="${escape(symbols[KINDS[id].icon])}" aria-label="${KINDS[id].label}"></m-button-group-item>`).join('')
    + '</m-button-group>' : '')
  // No device has no model nor size to show.
  + (models ? `<m-button class="device-stage__model"${attributes({ variant: 'text', size: 'xs', icon: symbols.expandMore, 'icon-position': 'end', 'aria-haspopup': 'menu', 'aria-label': `Model: ${device.label}`, hidden: device.kind === 'none' || null })}>${escape(device.label)}</m-button>`
    + `<span class="device-stage__summary"${device.kind === 'none' ? ' hidden' : ''}>${escape(deviceSummary(device))}</span>` : '')
  + (turnable ? iconButton({ icon: symbols.screenRotation, 'aria-label': 'Landscape', variant: 'standard', size: 'xs', toggle: true, ...(device.landscape ? { selected: true } : {}), 'data-turn': '', ...(turns(device.kind) ? {} : { hidden: true }) }) : '')
  + (config.devices.length > 1 || models || turnable ? '</div>' : '')
  + '<div class="device-stage__camera" role="group" aria-label="Zoom">'
  + iconButton({ icon: symbols.zoomOut, 'aria-label': 'Zoom out', variant: 'standard', size: 'xs', 'data-zoom': 'out' })
  + '<button type="button" class="device-stage__scale" aria-label="Real size"></button>'
  + iconButton({ icon: symbols.zoomIn, 'aria-label': 'Zoom in', variant: 'standard', size: 'xs', 'data-zoom': 'in' })
  + iconButton({ icon: symbols.fitScreen, 'aria-label': 'Fit the device', variant: 'standard', size: 'xs', 'data-zoom': 'fit' })
  + '</div></div>');
};

/** The bar over the window: a phone's and a tablet's status bar, a desktop's browser title bar; the frame's camera
 * cutout and home button are the sheet's, from the device's attributes. */
const bar = `<div class="device-stage__bar" aria-hidden="true">${statusBar}<div class="device-stage__titlebar"><span></span><span></span><span></span><span class="device-stage__address">md3.io</span></div></div>`;

/**
 * How a stage is drawn, beyond its configuration: the document of its real window (`window: true`), or, in place of a
 * named content, markup the caller has drawn (a playground's figure, its elements already rendered) and the catalog
 * module that brings it to life, if the page does not already. Markup is drawn in the page, never in a window.
 * `folded`: its controls start folded, for the settings button of the block around it (playground, withSettings).
 */
export type StageOptions = { frameDocument?: FrameDocument; markup?: string; module?: string; folded?: boolean };

/**
 * A stage as first painted, in the page's own response: the device in its frame, placed, its content drawn at the
 * device's size, and the controls' row (src/client/device-stage). The content is the page's (catalog.js defines its
 * elements, as on a component page), or, with `window: true`, a real window whose document is written in (srcdoc).
 */
export function deviceStage(config: StageConfig, options: StageOptions = {}): string {
  const device = deviceOf(modelFor(config.device, config.models?.[config.device]), config.landscape);
  const label = deviceLabel(config.title, device);
  const content = options.markup === undefined ? frameContent(config.content) : null;
  if (options.markup === undefined && !content) throw new Error(`No device stage content named ${config.content}`);
  const params = new URLSearchParams(config.params ?? {});
  const page = config.window === true && content && options.frameDocument ? options.frameDocument(config.content, params) : null;
  const module = options.module ?? content?.module;
  const query = params.toString();
  const address = `/frame/${encodeURIComponent(config.content)}/${query ? `?${query}` : ''}`;
  const frame = (source: string) => `<iframe class="device-stage__window" ${source} title="${escape(label)}" width="${device.width}" height="${device.height}"></iframe>`;
  const screen = config.window === 'near' && content ? frame(`src="${escape(address)}" loading="lazy"`)
    : page ? frame(`srcdoc="${escape(page)}"`)
    // The screen is the app's root: catalog.js defines its elements when it nears the screen, as on a component page.
    : `<div class="device-stage__window device-stage__screen${module ? ` catalog-visual catalog-visual--${module}` : ''}" role="region" aria-label="${escape(label)}">${options.markup ?? drawn(content!, params)}</div>`;
  return `<figure class="device-stage${config.still ? ' device-stage--still' : ''}" data-device-stage="${escape(JSON.stringify(config))}"${config.height ? ` style="--stage-height:${config.height}px"` : ''}>`
    // A still stage is not handled: no focus, no name of its own; its screen is named.
    + (config.still ? '<div class="device-stage__viewport">'
      : `<div class="device-stage__viewport" tabindex="0" role="group" aria-roledescription="device stage" aria-label="${escape(label)}: drag the frame to move it, Ctrl and the wheel or a pinch to zoom">`)
    // The display, the bar and the window, rounded as one: a corner is never taller than the bar under it.
    // No device alone has no bar to show.
    + `<div${attributes(deviceAttributes(device))}><div class="device-stage__display">${config.devices.some(kind => kind !== 'none') ? bar : ''}${screen}</div></div></div>`
    + (config.still ? '' : options.folded ? `<div class="device-stage__settings" data-playground-settings inert><div>${controls(config, device)}</div></div>` : controls(config, device))
    + placeScript
    + '</figure>';
}

/** The add-on's header scene, as a component's shows its own live (server.ts, deviceStageHeader): a still stage, the
 * iPhone 17 rising from the header's bottom edge, its top a fifth of the way down. */
export const deviceStageHero = (): string => deviceStage({
  content: 'inbox', title: 'Inbox', devices: ['phone'], device: 'phone', models: { phone: 'iphone-17' }, still: true,
  cameras: { phone: { zoom: 0.66, at: [0.5, 0], on: [0.5, 0.2] } },
});

/** The add-on's name and line, for its header and its page's description. */
export const DEVICE_STAGE = { name: 'Device stage', description: 'Show content on a phone, a tablet or a desktop, at the device\'s own size: choose the model, turn it, zoom and move it.' };

/** The add-on's Overview (/addons/device-stage/, on next and in development): one content on every device, turned, a
 * camera that frames a part, and the same content in a real window. Each section is a heading of On this page. */
export function deviceStageOverview(frameDocument: FrameDocument): { html: string; toc: { id: string; title: string }[] } {
  const sections: [id: string, title: string, text: string, stage: string][] = [
    ['every-device', 'Every device', 'The inbox is drawn by the server at the device\'s size. On a phone the scaffold shows one pane and the navigation bar; on a tablet, the navigation rail; on a desktop, both panes and the expanded rail. Choose the kind, its model, or turn it: the screen changes size, and the app follows its window size class. With no device, the app is alone on the stage, at the stage\'s own size.',
      deviceStage({ content: 'inbox', title: 'Inbox', devices: ['phone', 'tablet', 'desktop', 'none'], device: 'phone', height: 640 })],
    ['turned', 'Turned', 'An iPhone 17 turned sideways is 874 px wide, so expanded: the scaffold shows the list and the message side by side, with the navigation rail.',
      deviceStage({ content: 'inbox', title: 'Inbox', devices: ['phone', 'tablet'], device: 'phone', models: { phone: 'iphone-17' }, landscape: true, height: 560 })],
    ['a-part', 'A part of the device', 'A camera can frame a part of the device: here the phone\'s lower half, its navigation bar near the stage\'s edge. The rest of the phone runs off the stage; its frame is never cut.',
      deviceStage({ content: 'inbox', title: 'Inbox', devices: ['phone', 'tablet'], device: 'phone', height: 420,
        cameras: { phone: { zoom: 0.8, at: [0.5, 1], on: [0.5, 0.96] }, tablet: { zoom: 0.5, at: [0, 1], on: [0.04, 0.96] } } })],
    ['in-a-window', 'In a real window', 'The same inbox in a real window, for content that reads the window itself, as a dialog does for its full-screen layout on a phone. Further down a page, as here, the window loads as the stage nears the screen.',
      deviceStage({ content: 'inbox', title: 'Inbox', window: 'near', devices: ['phone', 'tablet', 'desktop'], device: 'phone', height: 640 }, { frameDocument })],
  ];
  return {
    html: sections.map(([id, title, text, stage]) => `<h2 id="${id}">${title}</h2>\n<p>${escape(text)}</p>\n${stage}`).join('\n'),
    toc: sections.map(([id, title]) => ({ id, title })),
  };
}
