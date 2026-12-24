import { describe, expect, test } from 'bun:test';
import { DEVICES, FIT_MARGIN, ZOOM_MAX, ZOOM_MIN, cameraView, deviceSize, deviceStyle, fitZoom, viewOf, zoomAround } from '../src/shared/device-stage';
import { deviceStage, frameBody, frameContent } from '../src/server/device-stage';

describe('device stage camera', () => {
  const stage = { width: 1000, height: 600 };
  test('a device is its window, its bar and its bezel', () => {
    expect(deviceSize(DEVICES.phone)).toEqual({ width: 412 + 20, height: 892 + 32 + 20 });
    expect(deviceStyle('tablet')).toContain('--window-width:834px');
  });
  test('fit shows the whole device inside the margin, centred', () => {
    const view = viewOf(DEVICES.phone, undefined, stage);
    const size = deviceSize(DEVICES.phone);
    expect(view.zoom).toBeCloseTo((600 - 2 * FIT_MARGIN) / size.height);
    expect(view.x + size.width * view.zoom / 2).toBeCloseTo(500);
    expect(view.y).toBeCloseTo(FIT_MARGIN);
    const desktop = deviceSize(DEVICES.desktop);
    expect(fitZoom(DEVICES.desktop, stage)).toBeCloseTo(Math.min((1000 - 2 * FIT_MARGIN) / desktop.width, (600 - 2 * FIT_MARGIN) / desktop.height));
    expect(fitZoom(DEVICES.desktop, { width: 600, height: 1000 })).toBeCloseTo((600 - 2 * FIT_MARGIN) / desktop.width);
  });
  test('a camera puts the device point `at` on the stage point `on`', () => {
    const view = viewOf(DEVICES.phone, { zoom: 0.8, at: [0.5, 1], on: [0.5, 0.96] }, stage);
    const size = deviceSize(DEVICES.phone);
    expect(view.x + 0.5 * size.width * 0.8).toBeCloseTo(500);
    expect(view.y + size.height * 0.8).toBeCloseTo(576);
  });
  test('the self-contained camera keeps the shared bounds', () => {
    const size = { width: 100, height: 100 };
    expect(cameraView(size, { zoom: 99 }, { width: 10, height: 10 }).zoom).toBe(ZOOM_MAX);
    expect(cameraView(size, { zoom: 0 }, { width: 10, height: 10 }).zoom).toBe(ZOOM_MIN);
    expect(cameraView(size, { zoom: 'fit' }, { width: 1000, height: 100 + 2 * FIT_MARGIN }).zoom).toBeCloseTo(1);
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
    expect(html).toContain('--window-width:412px;--window-height:892px');
    expect(html).toContain('--stage-height:500px');
    // The camera's maths, written as is, right after the viewport, so the device is placed at its first paint.
    expect(html).toMatch(/<\/div><\/div><script>\(f=>\{const c=JSON\.parse\(f\.dataset\.deviceStage\)/);
    expect(html).toContain('document.currentScript.parentElement');
  });
  test('a real window is a document of its own, written into the page', () => {
    const html = deviceStage({ content: 'inbox', title: 'Inbox', window: true, devices: ['phone'], device: 'phone' }, () => '<!doctype html><p class="app">"hi"</p>');
    expect(html).toContain('<iframe class="device-stage__window" srcdoc="&lt;!doctype html&gt;&lt;p class=&quot;app&quot;&gt;&quot;hi&quot;&lt;/p&gt;"');
    expect(html).toContain('width="412" height="892"');
    expect(html).not.toContain(' src=');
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
