// The device stage: a playground that shows its content in a real window on a device, and a camera that looks at the
// device. The content runs at the device's own size (a phone's 412 px window is a 412 px window, so every component
// follows the window size classes as M3 says); the camera only places and scales what is seen: zoom, and which point
// of the device sits where on the stage. A part of the device that leaves the stage is cut by the stage, never by the
// device's frame. Shared by the server (the first paint) and the client (the camera, the device switch).

/** The devices a stage can show: each window's size in CSS pixels and the frame around it. */
export const DEVICES = {
  // A phone in portrait: compact (under 600).
  phone: { label: 'Phone', icon: 'smartphone', width: 412, height: 892, bezel: 10, status: 32, radius: 44 },
  // A tablet in portrait: medium (600 to 839).
  tablet: { label: 'Tablet', icon: 'tablet', width: 834, height: 1194, bezel: 14, status: 28, radius: 32 },
  // A browser window on a desktop: large (1200 to 1599).
  desktop: { label: 'Desktop', icon: 'desktopWindows', width: 1440, height: 900, bezel: 1, status: 36, radius: 12 },
} as const;
export type DeviceId = keyof typeof DEVICES;
export type Device = typeof DEVICES[DeviceId];
export const isDevice = (id: unknown): id is DeviceId => typeof id === 'string' && Object.hasOwn(DEVICES, id);

/** The whole device as drawn: its window, the status or title bar over it, and the bezel around both. */
export const deviceSize = (device: Device): { width: number; height: number } =>
  ({ width: device.width + 2 * device.bezel, height: device.height + device.status + 2 * device.bezel });

/** The device's size and frame as custom properties: the stage's sheet draws the frame from them. */
export const deviceStyle = (id: DeviceId): string => {
  const device = DEVICES[id], size = deviceSize(device);
  return `--window-width:${device.width}px;--window-height:${device.height}px;--bezel:${device.bezel}px;--bar:${device.status}px;--radius:${device.radius}px;--device-width:${size.width}px;--device-height:${size.height}px`;
};

/**
 * Where the camera looks. `zoom` is the device's scale (1: its real size) or `fit`, the whole device in the stage.
 * The device's point `at` (fractions of its width and height) is put on the stage's point `on` (fractions of the
 * stage's): `{ zoom: 0.8, at: [0.5, 0], on: [0.5, 0.08] }` shows a phone's top from near the stage's top edge, its
 * bottom running off the stage.
 */
export type Camera = { zoom?: number | 'fit'; at?: readonly [number, number]; on?: readonly [number, number] };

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
  devices: readonly DeviceId[];
  device: DeviceId;
  cameras?: Partial<Record<DeviceId, Camera>>;
  /** The stage's height in CSS pixels. */
  height?: number;
};

export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 2;
/** The margin a fitted device keeps from the stage's edges, in CSS pixels. */
export const FIT_MARGIN = 24;

/** The view: the device's scale and where its top-left corner sits in the stage, in CSS pixels. */
export type View = { zoom: number; x: number; y: number };

export const clampZoom = (zoom: number): number => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));

/** The scale that shows the whole device in a stage of this size. */
export function fitZoom(device: Device, stage: { width: number; height: number }): number {
  const size = deviceSize(device);
  return clampZoom(Math.min((stage.width - 2 * FIT_MARGIN) / size.width, (stage.height - 2 * FIT_MARGIN) / size.height));
}

/**
 * The view a camera gives a device of this size in a stage of this size. Self-contained: the server writes it into the
 * page as is (src/server/device-stage.ts), so the device is placed before the stage's first paint; its bounds are
 * FIT_MARGIN, ZOOM_MIN and ZOOM_MAX (test/device-stage.test.ts holds them equal).
 */
export function cameraView(size: { width: number; height: number }, camera: Camera | undefined, stage: { width: number; height: number }): View {
  const clamp = (zoom: number) => Math.min(2, Math.max(0.1, zoom));
  const zoom = camera?.zoom === undefined || camera.zoom === 'fit'
    ? clamp(Math.min((stage.width - 48) / size.width, (stage.height - 48) / size.height)) : clamp(camera.zoom);
  const [ax, ay] = camera?.at ?? [0.5, 0.5];
  const [ox, oy] = camera?.on ?? [0.5, 0.5];
  return { zoom, x: ox * stage.width - ax * size.width * zoom, y: oy * stage.height - ay * size.height * zoom };
}

/** The view a camera gives in a stage of this size. */
export const viewOf = (device: Device, camera: Camera | undefined, stage: { width: number; height: number }): View =>
  cameraView(deviceSize(device), camera, stage);

/** The view scaled by `factor` around the stage's point (px, py): the device's point under it stays under it. */
export function zoomAround(view: View, factor: number, px: number, py: number): View {
  const zoom = clampZoom(view.zoom * factor);
  const k = zoom / view.zoom;
  return { zoom, x: px - (px - view.x) * k, y: py - (py - view.y) * k };
}

/** How much of the device stays on the stage, on each axis, however the reader moves or zooms it: never lost. */
export const KEEP_IN_VIEW = 64;

/** The view moved back, if need be, so at least KEEP_IN_VIEW pixels of the device stay on the stage on each axis. */
export function keepInView(view: View, size: { width: number; height: number }, stage: { width: number; height: number }): View {
  const width = size.width * view.zoom, height = size.height * view.zoom;
  const keepX = Math.min(KEEP_IN_VIEW, width, stage.width), keepY = Math.min(KEEP_IN_VIEW, height, stage.height);
  return { ...view, x: Math.min(stage.width - keepX, Math.max(keepX - width, view.x)), y: Math.min(stage.height - keepY, Math.max(keepY - height, view.y)) };
}

/**
 * Places a stage's device by its camera, and writes the zoom's label. Self-contained, with the camera given: the
 * server writes it into the page as is, with cameraView, so the device is placed before the first paint; the site's
 * script calls it for a stage that arrives with its navigation, whose inline scripts do not run.
 */
export function placeStage(figure: HTMLElement, view: typeof cameraView): void {
  const config = JSON.parse(figure.dataset.deviceStage || '{}');
  const device = figure.querySelector<HTMLElement>('.device-stage__device'), viewport = figure.querySelector<HTMLElement>('.device-stage__viewport');
  if (!device || !viewport) return;
  const size = { width: parseFloat(device.style.getPropertyValue('--device-width')), height: parseFloat(device.style.getPropertyValue('--device-height')) };
  const placed = view(size, (config.cameras || {})[config.device], { width: viewport.clientWidth, height: viewport.clientHeight });
  device.style.transform = `translate(${placed.x}px, ${placed.y}px) scale(${placed.zoom})`;
  const scale = figure.querySelector('.device-stage__scale');
  if (scale) scale.textContent = `${Math.round(placed.zoom * 100)}%`;
  figure.dataset.placed = '';
}
