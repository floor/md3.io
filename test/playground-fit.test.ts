import { afterEach, describe, expect, test } from 'bun:test';
import { firstFit } from '../src/client/playground/fit';

type Link = { isConnected: boolean; sheet: object | null };

const previous = {
  document: globalThis.document,
  requestAnimationFrame: globalThis.requestAnimationFrame,
};

afterEach(() => {
  Object.assign(globalThis, previous);
});

/** A server-drawn playground: one custom element, its shadow sheets, and the page sheets in the head. */
function page(options: { width: number; shadow: Link[] | null; head: Link[]; name?: string; photo?: boolean; shadowPhoto?: boolean; staged?: boolean; menu?: 'closed' | 'open' }) {
  const frames: FrameRequestCallback[] = [];
  const ready: (() => void)[] = [];
  const element = {
    localName: options.name ?? 'm-snackbar',
    shadowRoot: options.shadow ? { querySelectorAll: () => options.shadow, querySelector: (selector: string) => selector === 'img' && options.shadowPhoto ? {} : null } : null,
  };
  const dataset: Record<string, string | undefined> = {};
  const block = {
    dataset,
    classList: { contains: (name: string) => name === 'playground--staged' && !!options.staged },
    isConnected: true,
    clientWidth: options.width,
    querySelectorAll: () => [element, ...(options.menu ? [{ localName: 'm-menu', shadowRoot: null, hasAttribute: (name: string) => name === 'open' && options.menu === 'open' }] : [])],
    querySelector: (selector: string) => selector === 'img' && options.photo ? {} : null,
  };
  const doc = {
    readyState: 'loading',
    querySelectorAll: (selector: string) => selector === 'head link[rel="stylesheet"]' ? options.head : [],
    addEventListener: (_type: string, listener: () => void) => { ready.push(listener); },
  };
  Object.assign(globalThis, {
    document: doc,
    requestAnimationFrame: (callback: FrameRequestCallback) => { frames.push(callback); return frames.length; },
  });
  return { block, frames, dataset, ready, doc };
}

describe('first fit', () => {
  test('a drawn figure waits until scripts have run, so it is measured once', () => {
    const { block, frames, dataset, ready, doc } = page({
      width: 390,
      shadow: [{ isConnected: true, sheet: {} }],
      head: [{ isConnected: true, sheet: {} }],
    });
    let fitted = 0;
    firstFit(block as unknown as HTMLElement, () => { fitted++; });
    expect(fitted).toBe(0);
    expect(frames).toHaveLength(0);
    expect(ready).toHaveLength(1);
    doc.readyState = 'interactive';
    ready[0]!();
    expect(fitted).toBe(1);
    expect(dataset.playgroundFitted).toBe('');
  });

  test('waits for a shadow sheet instead of showing the figure at the wrong size', () => {
    const shadow = [{ isConnected: true, sheet: null as object | null }];
    const { block, frames, dataset, ready, doc } = page({ width: 390, shadow, head: [{ isConnected: true, sheet: {} }] });
    let fitted = 0;
    firstFit(block as unknown as HTMLElement, () => { fitted++; });
    expect(fitted).toBe(0);
    expect(dataset.playgroundFitted).toBeUndefined();
    expect(frames).toHaveLength(0);
    doc.readyState = 'interactive';
    ready[0]!();
    expect(fitted).toBe(0);
    expect(frames).toHaveLength(1);
    shadow[0]!.sheet = {};
    frames[0]!(0);
    expect(fitted).toBe(1);
    expect(dataset.playgroundFitted).toBe('');
  });

  test('leaves a figure with no size for a later frame, so a hidden one is not zoomed to nothing', () => {
    const { block, frames, dataset, ready, doc } = page({
      width: 0,
      shadow: [{ isConnected: true, sheet: {} }],
      head: [{ isConnected: true, sheet: {} }],
    });
    let fitted = 0;
    firstFit(block as unknown as HTMLElement, () => { fitted++; });
    expect(fitted).toBe(0);
    expect(frames).toHaveLength(0);
    doc.readyState = 'interactive';
    ready[0]!();
    expect(fitted).toBe(0);
    expect(frames).toHaveLength(1);
    block.clientWidth = 390;
    frames[0]!(0);
    expect(fitted).toBe(1);
    expect(dataset.playgroundFitted).toBe('');
  });

  test('fits a drawn scaffold screen before the rest of the page is parsed', () => {
    const { block, frames, dataset, ready } = page({
      width: 986,
      name: 'm-scaffold',
      shadow: [{ isConnected: true, sheet: {} }],
      head: [{ isConnected: true, sheet: {} }],
    });
    let fitted = 0;
    firstFit(block as unknown as HTMLElement, () => { fitted++; });
    expect(fitted).toBe(1);
    expect(dataset.playgroundFitted).toBe('');
    expect(frames).toHaveLength(0);
    expect(ready).toHaveLength(0);
  });

  test('a drawn scaffold screen still waits for its shadow sheets', () => {
    const sheet: Link = { isConnected: true, sheet: null };
    const { block, frames, dataset } = page({ width: 986, name: 'm-scaffold', shadow: [sheet], head: [] });
    let fitted = 0;
    firstFit(block as unknown as HTMLElement, () => { fitted++; });
    expect(fitted).toBe(0);
    expect(frames).toHaveLength(1);
    sheet.sheet = {};
    frames[0]!(0);
    expect(fitted).toBe(1);
    expect(dataset.playgroundFitted).toBe('');
  });

  test('fits a drawn figure that already contains a photo, before its script runs', () => {
    const { block, frames, dataset, ready } = page({
      width: 390,
      photo: true,
      shadow: [{ isConnected: true, sheet: {} }],
      head: [{ isConnected: true, sheet: {} }],
    });
    let fitted = 0;
    firstFit(block as unknown as HTMLElement, () => { fitted++; });
    expect(fitted).toBe(1);
    expect(dataset.playgroundFitted).toBe('');
    expect(frames).toHaveLength(0);
    expect(ready).toHaveLength(0);
  });

  test('fits a drawn figure whose photos are in its shadow root (a carousel), before its script runs', () => {
    const { block, frames, dataset, ready } = page({
      width: 390,
      name: 'm-carousel',
      shadowPhoto: true,
      shadow: [{ isConnected: true, sheet: {} }],
      head: [{ isConnected: true, sheet: {} }],
    });
    let fitted = 0;
    firstFit(block as unknown as HTMLElement, () => { fitted++; });
    expect(fitted).toBe(1);
    expect(dataset.playgroundFitted).toBe('');
    expect(frames).toHaveLength(0);
    expect(ready).toHaveLength(0);
  });

  test('shows a device stage as soon as its sheets are in, without measuring it: its own CSS places it', () => {
    const sheet: Link = { isConnected: true, sheet: null };
    const { block, frames, dataset, ready } = page({ width: 0, staged: true, shadow: [sheet], head: [{ isConnected: true, sheet: {} }] });
    let fitted = 0;
    firstFit(block as unknown as HTMLElement, () => { fitted++; });
    expect(dataset.playgroundFitted).toBeUndefined();
    sheet.sheet = {};
    frames.shift()!(0);
    expect(dataset.playgroundFitted).toBe('');
    expect(fitted).toBe(0);
    expect(ready).toHaveLength(0);
  });

  test('a closed menu, which the server does not draw, does not hold back the app on a device stage', () => {
    const sheet = { isConnected: true, sheet: {} };
    const shown = (options: Partial<Parameters<typeof page>[0]>) => {
      const { block, dataset } = page({ width: 0, name: 'm-scaffold', shadow: [sheet], head: [sheet], ...options });
      firstFit(block as unknown as HTMLElement, () => {});
      return dataset.playgroundFitted === '';
    };
    expect(shown({ staged: true, menu: 'closed' })).toBe(true);
    // One that is open waits for its script, and so does a figure that is the menu's own, not an app's.
    expect(shown({ staged: true, menu: 'open' })).toBe(false);
    expect(shown({ width: 390, menu: 'closed' })).toBe(false);
  });

  test('fits a photo already in the frame while its catalog figure is still empty', () => {
    const { block, frames, dataset } = page({
      width: 390,
      name: 'md3-catalog-snackbar-figure',
      shadow: null,
      photo: true,
      head: [{ isConnected: true, sheet: {} }],
    });
    let fitted = 0;
    firstFit(block as unknown as HTMLElement, () => { fitted++; });
    expect(fitted).toBe(1);
    expect(dataset.playgroundFitted).toBe('');
    expect(frames).toHaveLength(0);
    expect(globalThis.document.readyState).toBe('loading');
  });

  test('leaves a catalog figure with no photo hidden until its script draws it', () => {
    const { block, frames, dataset } = page({
      width: 390,
      name: 'md3-catalog-dialog-figure',
      shadow: null,
      head: [{ isConnected: true, sheet: {} }],
    });
    let fitted = 0;
    firstFit(block as unknown as HTMLElement, () => { fitted++; });
    expect(fitted).toBe(0);
    expect(dataset.playgroundFitted).toBeUndefined();
    expect(frames).toHaveLength(0);
  });
});
