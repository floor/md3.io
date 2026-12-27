import { describe, expect, test } from 'bun:test';
import { FIT_MARGIN, KEEP_IN_VIEW, KINDS, MODELS, ZOOM_MAX, ZOOM_MIN, cameraFor, cameraStyle, cameraView, deviceOf, deviceSize, deviceStyle, deviceSummary, fitZoom, keepInView, modelFor, modelsOf, sizeClass, viewOf, zoomAround } from '../src/shared/device-stage';
import { deviceStage, frameBody, frameContent } from '../src/server/device-stage';
import { showsDeviceStage } from '../src/shared/visibility';

const phone = deviceOf('pixel-10-pro'), desktop = deviceOf('window-1440');

describe('device stage models', () => {
  test('a phone\'s window is its screen under the status bar; a desktop\'s, the page under the title bar', () => {
    expect(phone).toMatchObject({ width: 427, height: 952 - 32, status: 32, bezelX: 10, bezelY: 10 });
    expect(deviceSize(phone)).toEqual({ width: 427 + 20, height: 952 + 20 });
    expect(desktop).toMatchObject({ width: 1440, height: 900, status: 36 });
    expect(deviceStyle(deviceOf('ipad-pro-11'))).toContain('--window-width:834px');
  });
  test('a turned phone is as wide as it was tall; a desktop does not turn', () => {
    const turned = deviceOf('iphone-17', true);
    expect(turned).toMatchObject({ landscape: true, screen: { width: 874, height: 402 }, width: 874, height: 402 - 32 });
    expect(deviceOf('window-1440', true)).toMatchObject({ landscape: false, width: 1440 });
    // A home button's chins go to the sides.
    expect(deviceOf('iphone-se')).toMatchObject({ bezelX: 12, bezelY: 72, screenRadius: 0, home: true });
    expect(deviceOf('iphone-se', true)).toMatchObject({ bezelX: 72, bezelY: 12 });
  });
  test('the size class is M3\'s, by the window\'s width', () => {
    expect([599, 600, 839, 840, 1199, 1200, 1599, 1600].map(sizeClass)).toEqual(['Compact', 'Medium', 'Medium', 'Expanded', 'Expanded', 'Large', 'Large', 'Extra-large']);
    expect(deviceSummary(deviceOf('iphone-17'))).toBe('402 × 874 · Compact');
    expect(deviceSummary(deviceOf('iphone-17', true))).toBe('874 × 402 · Expanded');
    expect(deviceSummary(deviceOf('ipad-pro-11'))).toBe('834 × 1210 · Medium');
    expect(deviceSummary(deviceOf('window-1920'))).toBe('Extra-large');
  });
  test('each kind has its models and its own default; a model of another kind is not taken', () => {
    for (const kind of Object.keys(KINDS) as (keyof typeof KINDS)[]) {
      // A device's kind offers a choice of models; no device, its one.
      expect(modelsOf(kind).length).toBeGreaterThan(kind === 'none' ? 0 : 2);
      expect(MODELS[KINDS[kind].model].kind).toBe(kind);
    }
    expect(modelFor('phone', 'iphone-se')).toBe('iphone-se');
    expect(modelFor('tablet', 'iphone-se')).toBe(KINDS.tablet.model);
    expect(modelFor('phone', 'nothing')).toBe(KINDS.phone.model);
  });
});

describe('device stage camera', () => {
  const stage = { width: 1000, height: 600 };
  test('fit shows the whole device inside the margin, centred', () => {
    const view = viewOf(phone, undefined, stage);
    const size = deviceSize(phone);
    expect(view.zoom).toBeCloseTo((600 - 2 * FIT_MARGIN) / size.height);
    expect(view.x + size.width * view.zoom / 2).toBeCloseTo(500);
    expect(view.y).toBeCloseTo(FIT_MARGIN);
    const wide = deviceSize(desktop);
    expect(fitZoom(desktop, stage)).toBeCloseTo(Math.min((1000 - 2 * FIT_MARGIN) / wide.width, (600 - 2 * FIT_MARGIN) / wide.height));
    expect(fitZoom(desktop, { width: 600, height: 1000 })).toBeCloseTo((600 - 2 * FIT_MARGIN) / wide.width);
  });
  test('a camera puts the device point `at` on the stage point `on`', () => {
    const view = viewOf(phone, { zoom: 0.8, at: [0.5, 1], on: [0.5, 0.96] }, stage);
    const size = deviceSize(phone);
    expect(view.x + 0.5 * size.width * 0.8).toBeCloseTo(500);
    expect(view.y + size.height * 0.8).toBeCloseTo(576);
  });
  test('the camera as CSS, which the server writes, is the client\'s view on a stage of any size', () => {
    // The CSS's own arithmetic, its container units and lengths as numbers.
    const evaluate = (css: string, stage: { width: number; height: number }, zoom = 0): number => new Function('zoom', 'tan', 'atan2', 'min', 'max', 'clamp', 'calc',
      `return ${css.replaceAll('100cqw', `${stage.width}`).replaceAll('100cqh', `${stage.height}`).replaceAll('px', '').replaceAll('var(--camera-zoom)', 'zoom')}`)(
      zoom, Math.tan, Math.atan2, Math.min, Math.max, (low: number, value: number, high: number) => Math.max(low, Math.min(high, value)), (value: number) => value);
    const cameras = [undefined, { zoom: 0.8, at: [0.5, 1], on: [0.5, 0.96] }, { zoom: 'fit' }, { margin: 44 }, { zoom: 1, margin: 44, at: [0.1, 0], on: [0, 0.2] }, { zoom: 99 }, { zoom: 0.4, least: 0.62 }, { least: 0.62 }, { least: 3 }, { zoom: 1, margin: 44, least: 3 }, { zoom: 1, margin: 40, least: 0.62, at: [0.5, 0.045], on: [0.5, 0] }] as const;
    for (const stage of [{ width: 288, height: 360 }, { width: 960, height: 480 }, { width: 1800, height: 700 }]) for (const camera of cameras) for (const device of [phone, desktop, deviceOf('none')]) {
      const style = cameraStyle(device, camera as never, true), size = device.kind === 'none' ? stage : deviceSize(device), view = cameraView(size, camera as never, stage);
      // Zoomed, for what opens in the top layer: percentages are the stage's, its pixels are the device's.
      const [, zoomCss, left, top] = style.match(/^--camera-zoom:(.*);zoom:var\(--camera-zoom\);left:((?:calc|max)\(.*\));top:(calc\(.*\))$/)!;
      const zoom = evaluate(zoomCss!, stage);
      expect(zoom).toBeCloseTo(view.zoom);
      const onStage = (css: string, length: number) => evaluate(css.replace(/([\d.]+)%/g, (_, part) => `(${part} * ${length / 100})`).replace(/([\d.]+)px/g, '($1 * zoom)'), stage, zoom);
      expect(onStage(left!, stage.width)).toBeCloseTo(view.x);
      expect(onStage(top!, stage.height)).toBeCloseTo(view.y);
      // Scaled, any other.
      const [, scale, x, y] = cameraStyle(device, camera as never).match(/^--camera-zoom:(.*);transform:translate\(((?:calc|max)\(.*\)), (calc\(100cqh.*\)|calc\([\d.]+ \* 100cqh.*\))\) scale\(var\(--camera-zoom\)\)$/)!;
      expect(scale).toBe(zoomCss!);
      expect(evaluate(x!, stage, zoom)).toBeCloseTo(view.x);
      expect(evaluate(y!, stage, zoom)).toBeCloseTo(view.y);
    }
  });
  test('the camera keeps the shared bounds', () => {
    const size = { width: 100, height: 100 };
    expect(cameraView(size, { zoom: 99 }, { width: 10, height: 10 }).zoom).toBe(ZOOM_MAX);
    expect(cameraView(size, { zoom: 0 }, { width: 10, height: 10 }).zoom).toBe(ZOOM_MIN);
    expect(cameraView(size, { zoom: 'fit' }, { width: 1000, height: 100 + 2 * FIT_MARGIN }).zoom).toBeCloseTo(1);
  });

  test("a camera is for the stage's own orientation: a device turned from it is shown whole", () => {
    const phone = { zoom: 0.7 }, desktop = { zoom: 0.5 }, cameras = { phone, desktop };
    const upright = deviceOf('pixel-10-pro'), turned = deviceOf('pixel-10-pro', true);
    expect(cameraFor({ cameras }, upright)).toBe(phone);
    expect(cameraFor({ cameras }, turned)).toBeUndefined();
    expect(cameraFor({ cameras, landscape: true }, turned)).toBe(phone);
    expect(cameraFor({ cameras, landscape: true }, upright)).toBeUndefined();
    // Turned, a device keeps the room its camera leaves for the stage's corner buttons.
    const room = cameraFor({ cameras: { phone: { zoom: 0.7, margin: 44, on: [0.5, 0.9] } } }, turned);
    expect(room).toEqual({ margin: 44 });
    const size = deviceSize(turned), view = viewOf(turned, room, { width: 568, height: 480 });
    expect(view.x).toBeGreaterThanOrEqual(44);
    expect(view.y).toBeCloseTo((480 - size.height * view.zoom) / 2);
    // A desktop does not turn: its camera holds on either stage.
    const screen = deviceOf(modelFor('desktop'));
    expect(cameraFor({ cameras }, screen)).toBe(desktop);
    expect(cameraFor({ cameras, landscape: true }, screen)).toBe(desktop);
    expect(cameraFor({}, deviceOf('none'))).toEqual({ zoom: 1 });
  });
  test('a device moved or zoomed away keeps a part of itself on the stage', () => {
    const size = { width: 400, height: 800 };
    const far = keepInView({ zoom: 0.5, x: 5000, y: -5000 }, size, stage);
    expect(far.x).toBe(stage.width - KEEP_IN_VIEW);
    expect(far.y).toBe(KEEP_IN_VIEW - 400);
    const near = { zoom: 0.5, x: 100, y: 50 };
    expect(keepInView(near, size, stage)).toEqual(near);
  });
  test('zooming keeps the point under the pointer and stays in its bounds', () => {
    const view = { zoom: 0.5, x: 100, y: 50 };
    const next = zoomAround(view, 2, 300, 200);
    expect(next.zoom).toBe(1);
    // The device point under (300, 200) before: ((300 - 100) / 0.5, (200 - 50) / 0.5); still there after.
    expect(next.x + 400 * next.zoom).toBeCloseTo(300);
    expect(next.y + 300 * next.zoom).toBeCloseTo(200);
    expect(zoomAround(view, 100, 0, 0).zoom).toBe(ZOOM_MAX);
    expect(zoomAround(view, 0.001, 0, 0).zoom).toBe(ZOOM_MIN);
  });
});

describe('device stage markup', () => {
  test('the screen is drawn in the page at the device size, placed before its first paint', () => {
    const html = deviceStage({ content: 'inbox', title: 'Inbox', devices: ['phone', 'desktop'], device: 'phone', height: 500 });
    expect(html).not.toContain('<iframe');
    expect(html).toContain('class="device-stage__window device-stage__screen catalog-visual catalog-visual--scaffold"');
    expect(html).toMatch(/<m-scaffold[^>]*navigation="auto"/);
    expect(html).toContain('--window-width:427px;--window-height:920px');
    expect(html).toContain('data-cutout="punch"');
    expect(html).toContain('--stage-height:500px');
    // The device is placed by the camera written on it, in CSS: at its first paint, with no script in the page.
    expect(html).toMatch(/class="device-stage__device [^>]*--device-width:447px[^>]*;--camera-zoom:[^>]*;transform:translate\(/);
    // Zoomed only for a content whose tooltips or menus open in the top layer: `zoom` loses thin lines (cameraStyle).
    expect(deviceStage({ content: 'inbox', title: 'Inbox', devices: ['phone'], device: 'phone', overlays: true })).toMatch(/;zoom:var\(--camera-zoom\);left:/);
    expect(html).not.toMatch(/<script>(?!window\.setClock)/);
    // The bar's clock has the visitor's time as the bar is parsed.
    expect(html).toContain('<span data-clock>9:30</span><script>window.setClock?.(document.currentScript.previousElementSibling)</script>');
    // The devices: material's connected group, the chosen one its value; the camera's controls.
    const group = html.match(/<m-button-group [^>]*>/)?.[0] ?? '';
    for (const attribute of ['class="device-stage__devices"', 'kind="connected"', 'selection="single"', 'required', 'value="phone"', 'aria-label="Device"']) expect(group).toContain(attribute);
    expect(html).toContain('<m-button-group-item value="desktop"');
    expect(html).toContain('data-zoom="fit"');
    // Small, zoomed out for a mouse (device-stage.css); the scale is material's button too.
    expect(group).toContain('size="s"');
    expect(html.match(/<m-icon-button [^>]*data-zoom="in"[^>]*>/)?.[0]).toContain('size="s"');
    expect(html).toMatch(/<m-button [^>]*class="device-stage__scale"[^>]*>|<m-button class="device-stage__scale"[^>]*>/);
    // The model's button, its size and class, and the turn.
    const model = html.slice(html.indexOf('class="device-stage__model"'), html.indexOf('</m-button>', html.indexOf('class="device-stage__model"')));
    for (const part of ['aria-haspopup="menu"', 'aria-label="Model: Pixel 10 Pro"', 'mtrl-button__icon--end', '</template>Pixel 10 Pro']) expect(model).toContain(part);
    expect(html).toContain('<span class="device-stage__summary">427 × 952 · Compact</span>');
    expect(html.match(/<m-icon-button [^>]*data-turn[^>]*>/)?.[0]).not.toMatch(/ hidden(=""|\s|>)/);
  });
  test('a stage can start on a model, turned; a desktop has no turn', () => {
    const html = deviceStage({ content: 'inbox', title: 'Inbox', devices: ['phone'], device: 'phone', models: { phone: 'iphone-17' }, landscape: true });
    expect(html).toContain('data-orientation="landscape"');
    expect(html).not.toContain('data-cutout');
    expect(html).toContain('aria-label="Inbox on iPhone 17, landscape"');
    expect(html).toContain('874 × 402 · Expanded');
    const desk = deviceStage({ content: 'inbox', title: 'Inbox', devices: ['desktop'], device: 'desktop', landscape: true });
    expect(desk).toContain('data-orientation="portrait"');
    // Only a desktop on offer: no turn drawn; with a phone too, it is drawn, hidden while the desktop shows.
    expect(desk).not.toContain('data-turn');
    const both = deviceStage({ content: 'inbox', title: 'Inbox', devices: ['phone', 'desktop'], device: 'desktop' });
    expect(both.match(/<m-icon-button [^>]*data-turn[^>]*>/)?.[0]).toMatch(/ hidden(=""|\s|>)/);
  });
  test('a real window is a document of its own, written into the page', () => {
    const html = deviceStage({ content: 'inbox', title: 'Inbox', window: true, devices: ['phone'], device: 'phone' }, { frameDocument: () => '<!doctype html><p class="app">"hi"</p>' });
    expect(html).toContain('<iframe class="device-stage__window" srcdoc="&lt;!doctype html&gt;&lt;p class=&quot;app&quot;&gt;&quot;hi&quot;&lt;/p&gt;"');
    expect(html).toContain('width="427" height="920"');
    expect(html).not.toContain(' src=');
  });
  test('a real window further down loads its own address as it nears the screen', () => {
    const html = deviceStage({ content: 'inbox', title: 'Inbox', window: 'near', devices: ['phone'], device: 'phone', params: { at: '2' } }, { frameDocument: () => 'unused' });
    expect(html).toContain('<iframe class="device-stage__window" src="/frame/inbox/?at=2" loading="lazy" title="Inbox on Pixel 10 Pro" width="427" height="920">');
    expect(html).not.toContain('srcdoc');
  });
  test('with no device, the content is alone on the stage, at the stage\'s size: no frame, no model, no turn', () => {
    const none = deviceOf('none');
    expect(none).toMatchObject({ kind: 'none', width: 0, height: 0, status: 0, bezelX: 0, bezelY: 0, radius: 0, screenRadius: 0, cutout: null });
    expect(modelsOf('none')).toEqual(['none']);
    expect(deviceStyle(none)).toBe('');
    expect(deviceSummary(none)).toBe('');
    const html = deviceStage({ content: 'dialog', title: 'Alarm sound dialog', devices: ['none', 'phone'], device: 'none' }, { markup: '<p class="drawn">A dialog</p>' });
    expect(html).toContain('<div class="device-stage__device device-stage__device--none" data-orientation="portrait" style="--camera-zoom:1;');
    // The caller's markup, in a screen named for the content, with no catalog module of its own (its page has one).
    expect(html).toContain('<div class="device-stage__window device-stage__screen" role="region" aria-label="Alarm sound dialog"><p class="drawn">A dialog</p></div>');
    expect(html).toContain('<m-button-group-item value="none"');
    expect(html.match(/<m-button [^>]*class="device-stage__model"[^>]*>/)?.[0] ?? html.match(/<m-button class="device-stage__model"[^>]*>/)?.[0]).toMatch(/ hidden(=""|\s|>)/);
    expect(html).toContain('<span class="device-stage__summary" hidden></span>');
    expect(html.match(/<m-icon-button [^>]*data-turn[^>]*>/)?.[0]).toMatch(/ hidden(=""|\s|>)/);
    // A stage with no device alone has neither a model nor a turn to offer: only the camera's controls.
    const alone = deviceStage({ content: 'dialog', title: 'Alarm sound dialog', devices: ['none'], device: 'none' }, { markup: '<p></p>' });
    for (const part of ['device-stage__choice', 'device-stage__model', 'device-stage__summary', 'data-turn', '<m-button-group']) expect(alone).not.toContain(part);
    expect(alone).toContain('data-zoom="fit"');
    // Its camera, with none given: the real size, in the middle of a stage of any size.
    expect(cameraView({ width: 800, height: 400 }, { zoom: 1 }, { width: 800, height: 400 })).toEqual({ zoom: 1, x: 0, y: 0 });
  });
  test('the inbox is one scaffold whose navigation follows its size', () => {
    expect(frameContent('nothing')).toBeNull();
    expect(() => deviceStage({ content: 'nothing', title: 'x', devices: ['phone'], device: 'phone' })).toThrow();
    const body = frameBody('inbox', new URLSearchParams())!;
    expect(body).toContain('data-module="scaffold"');
    expect(body).toMatch(/<m-scaffold[^>]*navigation="auto"/);
    expect(body).toContain('<m-navigation-bar');
    expect(body).toContain('<m-navigation-rail');
  });
});

describe('device stage pages', () => {
  test('shown in development and on next, not on md3.io', () => {
    expect(showsDeviceStage({ MD3_LIVE_RELOAD_PORT: '4303' })).toBe(true);
    expect(showsDeviceStage({ MD3_PREVIEW: 'next' })).toBe(true);
    expect(showsDeviceStage({})).toBe(false);
  });
  test('md3.io answers 404 at its pages, its windows and the former lab page', async () => {
    const { handleRequest } = await import('../server');
    for (const path of ['/addons/device-stage/', '/addons/device-stage/develop/', '/addons/device-stage/accessibility/', '/frame/inbox/', '/lab/device-stage/']) {
      const response = await handleRequest(new Request(`http://localhost${path}`));
      expect([path, response.status]).toEqual([path, 404]);
    }
  });
});

test("a camera's margin keeps room at each side: a narrow stage zooms out, a wide one keeps its zoom", () => {
  const size = { width: 400, height: 900 }, camera = { zoom: 0.7, margin: 44 };
  expect(cameraView(size, camera, { width: 600, height: 400 }).zoom).toBe(0.7);
  expect(cameraView(size, camera, { width: 288, height: 400 }).zoom).toBeCloseTo(0.5);
  expect(cameraView(size, { zoom: 0.7 }, { width: 288, height: 400 }).zoom).toBe(0.7);
});

test("a camera's least scale: a stage too narrow for it keeps the device's left edge in view", () => {
  const size = { width: 766, height: 1155 }, camera = { zoom: 1, margin: 40, least: 0.62, at: [0.5, 0], on: [0.5, 0] } as const;
  const wide = cameraView(size, camera, { width: 700, height: 500 });
  expect(wide.zoom).toBeCloseTo(620 / 766);
  expect(wide.x).toBeCloseTo(40);
  expect(cameraView(size, camera, { width: 340, height: 500 })).toMatchObject({ zoom: 0.62, x: 12 });
  expect(cameraView(size, { ...camera, least: undefined }, { width: 340, height: 500 }).zoom).toBeCloseTo(260 / 766);
});

test("a playground's stage starts with its controls folded, out of the keyboard's way; a page's own shows them", () => {
  const config = { content: 'inbox', title: 'Inbox', devices: ['phone'], device: 'phone' } as const;
  const folded = deviceStage({ ...config, devices: ['phone'] }, { markup: '<p>App</p>', folded: true });
  expect(folded).toMatch(/<div class="device-stage__settings" data-playground-settings inert><div><div class="device-stage__controls">/);
  const open = deviceStage({ ...config, devices: ['phone'] }, { markup: '<p>App</p>' });
  expect(open).toContain('device-stage__controls');
  expect(open).not.toContain('data-playground-settings');
});

test('the stage loads on its own, before the playgrounds that draw stages as they load', () => {
  // A process of its own: in this one, another test may have loaded the playgrounds already.
  const alone = Bun.spawnSync([process.execPath, '-e', "await import('./src/server/device-stage')"], { cwd: `${import.meta.dir}/..` });
  expect(alone.stderr.toString()).not.toContain('before initialization');
  expect(alone.exitCode).toBe(0);
});
