// The device stage: a playground that shows its content in a real window on a device, and a camera that looks at the
// device. A device is a model of its kind (a phone, a tablet, a desktop's window), upright or turned. The content runs
// at the device's own size (an iPhone 17's 402 px window is a 402 px window, so every component follows the window
// size classes as M3 says); the camera only places and scales what is seen: zoom, and which point
// of the device sits where on the stage. A part of the device that leaves the stage is cut by the stage, never by the
// device's frame. Shared by the server (the first paint) and the client (the camera, the device switch).

/** The kinds of device a stage offers, each a group of models, and the bar over their windows: a phone's and a
 * tablet's status bar, a desktop's browser title bar. No device is the content alone on the stage, at the stage's size,
 * as a playground shows a component. */
export const KINDS = {
  none: { label: 'No device', icon: 'category', model: 'none', status: 0 },
  phone: { label: 'Phone', icon: 'smartphone', model: 'pixel-10-pro', status: 32 },
  tablet: { label: 'Tablet', icon: 'tablet', model: 'ipad-pro-11', status: 28 },
  desktop: { label: 'Desktop', icon: 'desktopWindows', model: 'window-1440', status: 36 },
} as const;
export type DeviceKind = keyof typeof KINDS;
export const isKind = (id: unknown): id is DeviceKind => typeof id === 'string' && Object.hasOwn(KINDS, id);

/** The frames, drawn rather than measured: one per family, its bezel, its corners and the camera's cutout. `chin` is
 * the bezel above and below the screen of a phone with a home button, whose screen corners are square. */
type Frame = { bezel: number; radius: number; cutout?: 'island' | 'notch' | 'punch'; chin?: number; home?: true };
const FRAMES = {
  island: { bezel: 10, radius: 56, cutout: 'island' },
  notch: { bezel: 10, radius: 50, cutout: 'notch' },
  home: { bezel: 12, radius: 52, chin: 72, home: true },
  android: { bezel: 10, radius: 46, cutout: 'punch' },
  flip: { bezel: 9, radius: 40, cutout: 'punch' },
  fold: { bezel: 10, radius: 26, cutout: 'punch' },
  ipad: { bezel: 16, radius: 34 },
  tab: { bezel: 14, radius: 28 },
  window: { bezel: 1, radius: 12 },
  none: { bezel: 0, radius: 0 },
} as const satisfies Record<string, Frame>;

/**
 * The models, by kind. A phone's and a tablet's size is its whole screen in CSS pixels, in portrait; its app's window
 * is the screen under the status bar. A desktop's is its browser window's page.
 * - The iPhones but the SE, the Pixels and the Galaxy foldables: the screen sizes of Playwright 1.63's device list
 *   (playwright-core, deviceDescriptorsSource.json, read 2026-12-24), the list its emulation uses.
 * - The iPhone SE and the iPads: their makers' resolution in pixels (Apple's Tech Specs, read 2026-12-24) at 2 pixels
 *   to the CSS pixel, Playwright's scale for them: SE 1334 by 750 (https://support.apple.com/en-us/111866), iPad mini
 *   (A17 Pro) 2266 by 1488 (https://support.apple.com/en-us/121456), iPad Air 11-inch (M3) 2360 by 1640
 *   (https://support.apple.com/en-us/122241), iPad Pro 11-inch (M5) 2420 by 1668 (https://support.apple.com/en-us/125406).
 * - The Galaxy Tab S9: Playwright's size, which for a tablet is its whole screen (640 by 1024 at its scale of 2.5).
 * - A desktop: common browser windows.
 * - No device: no size of its own; the stage's.
 */
export const MODELS = {
  none: { kind: 'none', label: 'No device', width: 0, height: 0, frame: FRAMES.none },
  'iphone-se': { kind: 'phone', group: 'iPhone', label: 'iPhone SE', width: 375, height: 667, frame: FRAMES.home },
  'iphone-13-mini': { kind: 'phone', group: 'iPhone', label: 'iPhone 13 mini', width: 375, height: 812, frame: FRAMES.notch },
  'iphone-17': { kind: 'phone', group: 'iPhone', label: 'iPhone 17', width: 402, height: 874, frame: FRAMES.island },
  'iphone-air': { kind: 'phone', group: 'iPhone', label: 'iPhone Air', width: 420, height: 912, frame: FRAMES.island },
  'iphone-17-pro-max': { kind: 'phone', group: 'iPhone', label: 'iPhone 17 Pro Max', width: 440, height: 956, frame: FRAMES.island },
  'pixel-10': { kind: 'phone', group: 'Android', label: 'Pixel 10', width: 360, height: 808, frame: FRAMES.android },
  'pixel-10-pro': { kind: 'phone', group: 'Android', label: 'Pixel 10 Pro', width: 427, height: 952, frame: FRAMES.android },
  'galaxy-z-flip-7': { kind: 'phone', group: 'Android', label: 'Galaxy Z Flip 7', width: 360, height: 840, frame: FRAMES.flip },
  'galaxy-z-fold-7': { kind: 'phone', group: 'Android', label: 'Galaxy Z Fold 7, open', width: 984, height: 1092, frame: FRAMES.fold },
  'ipad-mini': { kind: 'tablet', group: 'iPad', label: 'iPad mini', width: 744, height: 1133, frame: FRAMES.ipad },
  'ipad-air-11': { kind: 'tablet', group: 'iPad', label: 'iPad Air 11-inch', width: 820, height: 1180, frame: FRAMES.ipad },
  'ipad-pro-11': { kind: 'tablet', group: 'iPad', label: 'iPad Pro 11-inch', width: 834, height: 1210, frame: FRAMES.ipad },
  'galaxy-tab-s9': { kind: 'tablet', group: 'Android', label: 'Galaxy Tab S9', width: 640, height: 1024, frame: FRAMES.tab },
  'window-1024': { kind: 'desktop', label: '1024 × 768', width: 1024, height: 768, frame: FRAMES.window },
  'window-1280': { kind: 'desktop', label: '1280 × 800', width: 1280, height: 800, frame: FRAMES.window },
  'window-1440': { kind: 'desktop', label: '1440 × 900', width: 1440, height: 900, frame: FRAMES.window },
  'window-1920': { kind: 'desktop', label: '1920 × 1080', width: 1920, height: 1080, frame: FRAMES.window },
} as const satisfies Record<string, { kind: DeviceKind; group?: string; label: string; width: number; height: number; frame: Frame }>;
export type ModelId = keyof typeof MODELS;
export const isModel = (id: unknown): id is ModelId => typeof id === 'string' && Object.hasOwn(MODELS, id);
/** A kind's models, in the menu's order. */
export const modelsOf = (kind: DeviceKind): ModelId[] => (Object.keys(MODELS) as ModelId[]).filter(id => MODELS[id].kind === kind);
/** The model a stage shows for a kind: its configuration's, if of that kind, or the kind's own. */
export const modelFor = (kind: DeviceKind, chosen?: string): ModelId =>
  (isModel(chosen) && MODELS[chosen].kind === kind ? chosen : KINDS[kind].model);
/** Phones and tablets turn; a desktop's window does not, nor the content alone. */
export const turns = (kind: DeviceKind): boolean => kind === 'phone' || kind === 'tablet';

/** A device as drawn: a model, turned or not. Its window is what its app gets; the bar is over it, the bezel around. */
export type Device = {
  kind: DeviceKind; model: ModelId; label: string; landscape: boolean;
  /** The screen as named (a phone's whole screen, a desktop's page), turned. */
  screen: { width: number; height: number };
  width: number; height: number; status: number;
  bezelX: number; bezelY: number; radius: number; screenRadius: number;
  cutout: 'island' | 'notch' | 'punch' | null; home: boolean;
};

export function deviceOf(model: ModelId, landscape = false): Device {
  const { kind, label, width, height, frame } = MODELS[model] as { kind: DeviceKind; label: string; width: number; height: number; frame: Frame };
  const turned = landscape && turns(kind);
  const screen = turned ? { width: height, height: width } : { width, height };
  const status = KINDS[kind].status;
  const chin = frame.chin ?? frame.bezel;
  return {
    kind, model, label, landscape: turned, screen,
    // A phone's and a tablet's status bar is part of its screen; a desktop's title bar is the browser's, above the page.
    width: screen.width, height: kind === 'desktop' ? screen.height : screen.height - status, status,
    bezelX: turned ? chin : frame.bezel, bezelY: turned ? frame.bezel : chin,
    radius: frame.radius, screenRadius: frame.home ? 0 : frame.radius - frame.bezel,
    cutout: frame.cutout ?? null, home: !!frame.home,
  };
}

/**
 * M3's window size classes by the window's width: compact under 600 dp, medium 600 to 839, expanded 840 to 1199,
 * large 1200 to 1599, extra-large 1600 and up (https://m3.material.io/foundations/layout/applying-layout/window-size-classes,
 * read 2026-12-24; material's own defaults are the same). The stage names the class its content meets; the client
 * reads it from material (observeSize) once there.
 */
export const SIZE_CLASSES = [['Compact', 0], ['Medium', 600], ['Expanded', 840], ['Large', 1200], ['Extra-large', 1600]] as const;
export const sizeClass = (width: number): string => SIZE_CLASSES.reduce<string>((name, [label, min]) => (width >= min ? label : name), 'Compact');

/** The device's size and class as the controls write them, "402 × 874 · Compact"; a desktop's class alone, its
 * window named by its size. */
export const deviceSummary = (device: Device, size = sizeClass(device.width)): string =>
  (device.kind === 'none' ? '' : device.kind === 'desktop' ? size : `${device.screen.width} × ${device.screen.height} · ${size}`);

/** The stage's name for a device: "Inbox on iPhone 17, landscape", "Inbox on a 1440 × 900 window"; with no device,
 * the content's own. */
export const deviceLabel = (title: string, device: Device): string => device.kind === 'none' ? title :
  `${title} on ${device.kind === 'desktop' ? `a ${device.label} window` : device.label}${device.landscape ? ', landscape' : ''}`;

/** The whole device as drawn: its window, the bar over it, and the bezel around both. */
export const deviceSize = (device: Device): { width: number; height: number } =>
  ({ width: device.width + 2 * device.bezelX, height: device.height + device.status + 2 * device.bezelY });

/** The device's size and frame as custom properties: the stage's sheet draws the frame from them. No device has
 * none: the sheet gives it the stage's size. */
export const deviceStyle = (device: Device): string => {
  if (device.kind === 'none') return '';
  const size = deviceSize(device);
  return `--window-width:${device.width}px;--window-height:${device.height}px;--bezel-x:${device.bezelX}px;--bezel-y:${device.bezelY}px;--bar:${device.status}px;--radius:${device.radius}px;--screen-radius:${device.screenRadius}px;--device-width:${size.width}px;--device-height:${size.height}px`;
};

/** The device element's own attributes: its kind, its turn, its cutout and its home button, for the sheet. */
export const deviceAttributes = (device: Device): Record<string, string | null> => ({
  class: `device-stage__device device-stage__device--${device.kind}`,
  'data-orientation': device.landscape ? 'landscape' : 'portrait',
  'data-cutout': device.landscape ? null : device.cutout,
  'data-home': device.home ? '' : null,
  style: deviceStyle(device) || null,
});

/**
 * Where the camera looks. `zoom` is the device's scale (1: its real size) or `fit`, the whole device in the stage.
 * The device's point `at` (fractions of its width and height) is put on the stage's point `on` (fractions of the
 * stage's): `{ zoom: 0.8, at: [0.5, 0], on: [0.5, 0.08] }` shows a phone's top from near the stage's top edge, its
 * bottom running off the stage. `margin`: the least room, in CSS pixels, at each side of the device; a stage too narrow
 * for it zooms out, but not under `least`: from there the device keeps its left edge in view and runs off the other
 * side, so a tablet on a phone's page can still be read.
 */
export type Camera = { zoom?: number | 'fit'; margin?: number; least?: number; at?: readonly [number, number]; on?: readonly [number, number] };

/**
 * A stage: its content, the devices offered and each one's camera. The content is drawn in the page, by the server,
 * in a screen at the device's size: what sizes itself by its container (material's scaffold) adapts as in a window.
 * A real window instead is for content that reads the window itself (its media queries, its overlays on the body or
 * in the top layer): `window: true` writes its document into the page (srcdoc), for a stage seen on load;
 * `window: 'near'` loads its own address (/frame/<content>/) as the stage nears the screen, for one further down,
 * where the request costs nothing seen and the page stays light.
 */
export type StageConfig = {
  content: string;
  window?: boolean | 'near';
  params?: Record<string, string>;
  title: string;
  /** The kinds offered, and the one shown first. */
  devices: readonly DeviceKind[];
  device: DeviceKind;
  /** The model each kind shows first (the kind's own otherwise); the reader chooses another in the stage's menu. */
  models?: Partial<Record<DeviceKind, ModelId>>;
  /** Phones and tablets turned sideways first, or only the kinds named; the reader turns them with the stage's button. */
  landscape?: boolean | readonly DeviceKind[];
  cameras?: Partial<Record<DeviceKind, Camera>>;
  /** The stage's height in CSS pixels. */
  height?: number;
  /** What a desktop's address bar says: `md3.io` otherwise. */
  address?: string;
  /** The content opens material's tooltips or menus, which the browser's top layer holds: the device is scaled with
   * `zoom`, which they read, not with a transform (cameraStyle). */
  overlays?: boolean;
  /** A stage shown, not handled, as in a page's header: no controls, no drag or zoom; its camera places the device,
   * again as the stage resizes. The content stays live. */
  still?: boolean;
};

export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 2;
/** The margin a fitted device keeps from the stage's edges, in CSS pixels. */
export const FIT_MARGIN = 24;
/** What stays before a device too wide for its stage (a camera's `least`), in CSS pixels. */
export const EDGE = 12;

/** The view: the device's scale and where its top-left corner sits in the stage, in CSS pixels. */
export type View = { zoom: number; x: number; y: number };

export const clampZoom = (zoom: number): number => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));

/** The scale that shows the whole device in a stage of this size. */
export function fitZoom(device: Device, stage: { width: number; height: number }): number {
  const size = deviceSize(device);
  return clampZoom(Math.min((stage.width - 2 * FIT_MARGIN) / size.width, (stage.height - 2 * FIT_MARGIN) / size.height));
}

/**
 * The view a camera gives a device of this size in a stage of this size. The server writes the
 * same view as CSS (cameraStyle).
 */
export function cameraView(size: { width: number; height: number }, camera: Camera | undefined, stage: { width: number; height: number }): View {
  const wanted = camera?.zoom === undefined || camera.zoom === 'fit'
    ? Math.min((stage.width - 2 * FIT_MARGIN) / size.width, (stage.height - 2 * FIT_MARGIN) / size.height) : camera.zoom;
  const zoom = clampZoom(Math.max(camera?.least ?? 0, camera?.margin === undefined ? wanted : Math.min(wanted, (stage.width - 2 * camera.margin) / size.width)));
  const [ax, ay] = camera?.at ?? [0.5, 0.5];
  const [ox, oy] = camera?.on ?? [0.5, 0.5];
  const x = ox * stage.width - ax * size.width * zoom;
  return { zoom, x: camera?.least === undefined ? x : Math.max(EDGE, x), y: oy * stage.height - ay * size.height * zoom };
}

/** Whether a stage shows this kind sideways first. */
export const startsTurned = ({ landscape = false }: Pick<StageConfig, 'landscape'>, kind: DeviceKind): boolean => typeof landscape === 'boolean' ? landscape : landscape.includes(kind);

/**
 * The camera a stage gives a device. A camera is set for the stage's own orientation: a device the reader turned from
 * it is shown whole (fitted), within the camera's margin if it has one. No device is at its real size unless its
 * camera says otherwise.
 */
export const cameraFor = (config: Pick<StageConfig, 'cameras' | 'landscape'>, device: Device): Camera | undefined => {
  if (device.kind === 'none') return config.cameras?.none ?? { zoom: 1 };
  const own = config.cameras?.[device.kind];
  if (!turns(device.kind) || device.landscape === startsTurned(config, device.kind)) return own;
  return own?.margin === undefined ? undefined : { margin: own.margin };
};

/** The view a camera gives in a stage of this size. */
export const viewOf = (device: Device, camera: Camera | undefined, stage: { width: number; height: number }): View =>
  cameraView(deviceSize(device), camera, stage);

/** The view scaled by `factor` around the stage's point (px, py): the device's point under it stays under it. */
export function zoomAround(view: View, factor: number, px: number, py: number): View {
  const zoom = clampZoom(view.zoom * factor);
  const k = zoom / view.zoom;
  return { zoom, x: px - (px - view.x) * k, y: py - (py - view.y) * k };
}

/** A view as the device's own style, once the client places it (cameraStyle says which way scales what). */
export const viewStyle = ({ zoom, x, y }: View, zoomed: boolean): Record<'zoom' | 'left' | 'top' | 'transform', string> => zoomed
  ? { zoom: String(zoom), left: '0', top: '0', transform: `translate(${x / zoom}px, ${y / zoom}px)` }
  : { zoom: '', left: '', top: '', transform: `translate(${x}px, ${y}px) scale(${zoom})` };

/** How much of the device stays on the stage, on each axis, however the reader moves or zooms it: never lost. */
export const KEEP_IN_VIEW = 64;

/** The view moved back, if need be, so at least KEEP_IN_VIEW pixels of the device stay on the stage on each axis. */
export function keepInView(view: View, size: { width: number; height: number }, stage: { width: number; height: number }): View {
  const width = size.width * view.zoom, height = size.height * view.zoom;
  const keepX = Math.min(KEEP_IN_VIEW, width, stage.width), keepY = Math.min(KEEP_IN_VIEW, height, stage.height);
  return { ...view, x: Math.min(stage.width - keepX, Math.max(keepX - width, view.x)), y: Math.min(stage.height - keepY, Math.max(keepY - height, view.y)) };
}

/**
 * The same view as cameraView's, as CSS on the stage's own size (its viewport is a size container): the server writes it
 * on the device, so it is placed in the first paint and follows the stage's width with no script and no measuring (the
 * owner, 2026-12-26: the phone came after its page). `tan(atan2(a, b))` is a / b for two lengths, as a number.
 *
 * The device is scaled with a transform, which draws thin lines and small dots evenly at any scale. `zoomed`, for a
 * screen in the page whose tooltips and menus open in the top layer (`overlays`): a transform does not scale those, and
 * they read `zoom` (https://github.com/floor/material/issues/2282). But `zoom` lays the content out again in whole
 * pixels: under 1, a list's dividers are drawn or lost by where they fall. Its place is in percentages: its own pixels
 * are zoomed, and browsers do not agree on container units there.
 */
export function cameraStyle(device: Device, camera: Camera | undefined, zoomed = false): string {
  const none = device.kind === 'none', size = deviceSize(device);
  const width = none ? '100cqw' : `${size.width}px`, height = none ? '100cqh' : `${size.height}px`;
  const ratio = (length: string, room: number, of: string) => `tan(atan2(${length} - ${2 * room}px, ${of}))`;
  const fits = camera?.zoom === undefined || camera.zoom === 'fit';
  const wanted = fits ? `${ratio('100cqw', FIT_MARGIN, width)}, ${ratio('100cqh', FIT_MARGIN, height)}` : String(clampZoom(Math.max(camera.least ?? 0, camera.zoom as number)));
  const bounds = camera?.margin === undefined ? wanted : `${wanted}, ${ratio('100cqw', camera.margin, width)}`;
  const zoom = bounds.includes(',') ? `clamp(${clampZoom(camera?.least ?? 0)}, min(${bounds}), ${ZOOM_MAX})` : bounds;
  const [ax, ay] = camera?.at ?? [0.5, 0.5], [ox, oy] = camera?.on ?? [0.5, 0.5];
  if (zoomed) {
    const place = (on: number, at: number, length: number) => `calc(${on * 100}% - ${none ? `${at * 100}% * var(--camera-zoom)` : `${at * length}px`})`;
    const left = place(ox, ax, size.width);
    return `--camera-zoom:${zoom};zoom:var(--camera-zoom);left:${camera?.least === undefined ? left : `max(${EDGE}px / var(--camera-zoom), ${left})`};top:${place(oy, ay, size.height)}`;
  }
  const across = `calc(${ox} * 100cqw - ${ax} * ${width} * var(--camera-zoom))`;
  return `--camera-zoom:${zoom};transform:translate(${camera?.least === undefined ? across : `max(${EDGE}px, ${across})`}, calc(${oy} * 100cqh - ${ay} * ${height} * var(--camera-zoom))) scale(var(--camera-zoom))`;
}
