import { describe, expect, test } from 'bun:test';
import { PARTS, SCAFFOLDS, ids, isFrame, readLayout, scaffoldsOf, spotOf, spotsOf, startOf, targetsOf, withNode, withOptions, without, type BuiltNode, type Frame, type PartId, type ScaffoldId } from '../src/shared/builder';
import { builderPage, controlsOf, layoutAnswer, layoutCodes, LONGEST_LAYOUT } from '../src/server/builder';

const parts = Object.keys(PARTS) as PartId[];
const at = (layout: Frame, name: string) => targetsOf(layout, { part: 'button' }).find(target => target.name === name)!;
/** An app with one component, in the first place that takes it. */
const holding = (part: PartId, options: Record<string, string | boolean> = {}) => {
  const empty = startOf('list-detail', ids(), true);
  const layout = withNode(empty, targetsOf(empty, { scaffold: 'message' })[1]!, startOf('message', ids(['n40']), true));
  return withNode(layout, targetsOf(layout, { part })[0]!, { id: 'n90', part, options });
};

describe('the layout model', () => {
  test('every scaffold starts as a layout it reads back', () => {
    for (const id of scaffoldsOf('app')) {
      const layout = startOf(id, ids());
      expect(readLayout(JSON.parse(JSON.stringify(layout)))).toEqual(layout);
      const names = [layout.id, ...spotsOf(layout).map(({ node }) => node.id)];
      expect(new Set(names).size).toBe(names.length);
    }
  });

  test('a module goes in a pane and its own places take the components', () => {
    const empty = startOf('list-detail', ids(), true);
    const panes = targetsOf(empty, { scaffold: 'message' });
    expect(panes.map(({ name }) => name)).toEqual(['List', 'Detail']);
    const nested = withNode(empty, panes[1]!, startOf('message', ids(['n50']), true));
    expect(targetsOf(nested, { part: 'button' }).map(({ name }) => name)).toEqual(['List', 'Detail › Content', 'Detail › Bottom rail']);
    // One level deep: a module takes no module, and the navigation is the app's.
    expect(targetsOf(nested, { scaffold: 'form' }).map(({ name }) => name)).toEqual(['List', 'Detail']);
    expect(targetsOf(nested, { part: 'navigation' }).map(({ name }) => name)).toEqual(['Navigation']);
  });

  test('components are added, moved, changed and removed', () => {
    let layout = startOf('single-pane', ids(), true);
    for (const id of ['n11', 'n12', 'n13']) layout = withNode(layout, at(layout, 'Main'), { id, part: 'button', options: {} });
    const order = () => layout.places.main!.map(({ id }) => id);
    layout = withNode(layout, at(layout, 'Main'), layout.places.main![0]!, 2);
    expect(order()).toEqual(['n12', 'n11', 'n13']);
    layout = withNode(layout, at(layout, 'Main'), layout.places.main![2]!, 0);
    expect(order()).toEqual(['n13', 'n12', 'n11']);
    layout = withOptions(layout, 'n12', { text: 'Save' });
    expect((spotOf(layout, 'n12')!.node as { options: object }).options).toEqual({ text: 'Save' });
    layout = without(layout, 'n13');
    expect(order()).toEqual(['n12', 'n11']);
  });

  test('a layout that is not one is refused', () => {
    const good = () => JSON.parse(JSON.stringify(startOf('list-detail', ids())));
    const broken: ((layout: any) => void)[] = [
      layout => { layout.scaffold = 'constructor'; }, layout => { layout.scaffold = 'message'; }, layout => { layout.places.top[0].part = 'list'; },
      layout => { layout.places.list[0].part = 'toString'; }, layout => { layout.places.list[0].id = layout.id; }, layout => { layout.places.list[0].id = '"><script>'; },
      layout => { layout.places.top.push({ id: 'n77', part: 'app-bar', options: {} }); }, layout => { layout.places.list = 'x'; },
      layout => { layout.places.detail[0].places.main = [startOf('form', ids(['n200']))]; },
      layout => { layout.places.list = Array.from({ length: 80 }, (_, index) => ({ id: `n${100 + index}`, part: 'button' })); },
    ];
    for (const change of broken) { const layout = good(); change(layout); expect(readLayout(layout)).toBeNull(); }
    for (const other of [null, 3, 'x', [], {}]) expect(readLayout(other)).toBeNull();
  });
});

describe('what the server writes', () => {
  test('every option of every component has its figure and its code in every framework', () => {
    for (const part of parts) for (const control of controlsOf(part)) {
      const values = control.options ?? (typeof control.initial === 'boolean' ? [true, false] : ['<b>"It\'s" & so</b>']);
      for (const value of values) {
        const layout = holding(part, { [control.key]: value as string | boolean });
        expect(layoutAnswer(layout)).toContain('data-node=\\"n90\\"');
        const codes = layoutCodes(layout);
        expect(Object.keys(codes).sort()).toEqual(['html', 'react', 'solid', 'svelte', 'vanilla', 'vue']);
        for (const code of Object.values(codes)) expect(code).not.toMatch(/undefined|\[object|data-node|data-place|data-frame/);
      }
    }
  }, 30_000);

  test('a text is a text: no markup of the reader\'s reaches the figure', () => {
    for (const part of parts) for (const control of controlsOf(part)) {
      if (control.options || typeof control.initial === 'boolean') continue;
      const { markup } = JSON.parse(layoutAnswer(holding(part, { [control.key]: '<img src=x onerror=alert(1)>"' }))) as { markup: string };
      expect(markup).not.toContain('<img src=x');
    }
  });

  test('the code is an app of the scaffold, in regions, never at pixels', () => {
    for (const id of scaffoldsOf('app')) for (const code of Object.values(layoutCodes(startOf(id, ids())))) {
      expect(code).not.toMatch(/property-|<svg|data:image|shadowrootmode/);
      expect(code.toLowerCase()).toContain('scaffold');
      expect(code).not.toMatch(/position: absolute/);
    }
  });

  test('the most a layout holds can be asked for', () => {
    const next = ids();
    const layout = startOf('list-detail', next);
    while (spotsOf(layout).length < 59) layout.places.list!.push({ id: next(), part: 'text', options: { body: 'They keep a table until noon.' } } satisfies BuiltNode);
    expect(readLayout(layout)).not.toBeNull();
    expect(JSON.stringify(layout).length).toBeLessThan(LONGEST_LAYOUT);
  });

  test('the page is a Playground with its builder, its figure drawn', () => {
    const { html } = builderPage();
    expect(html).toContain('playground--builder');
    for (const part of parts) expect(html).toContain(`data-add-part="${part}"`);
    for (const id of scaffoldsOf('module') as ScaffoldId[]) expect(html).toContain(`data-add-scaffold="${id}"`);
    expect(Object.values(SCAFFOLDS).every(({ places }) => places.length > 0)).toBe(true);
    expect(spotsOf(startOf('list-detail', ids())).some(({ node }) => isFrame(node))).toBe(true);
  });
});
