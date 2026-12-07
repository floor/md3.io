import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { elementMeta } from '../src/server/elements-meta';
import { elementConfig, initialComponentState, type ComponentState } from '../src/shared/components';
import { plannedElement } from '../src/shared/frameworks';
import { dividerFrame, elementStage, type ElementStageSlug } from '../src/shared/stage-elements';
import { MAX_STAGE_PIXEL_DIFFERENCE, requestedStageElements, stageVisualProblems, checkStageScenario } from '../scripts/stage-element-checks';

type Mounted = { element: HTMLElement; ready(): void; destroy(): void };
type Mount = (slug: ElementStageSlug, state: ComponentState, sync: (values: ComponentState) => void, message: (value: string) => void, adopt: boolean) => Mounted;

// Execute the actual mounting/listener functions without loading the iframe's
// unrelated components. EventTarget and queued timers exercise the stale event.
function fixture() {
  const source = readFileSync('src/client/preview.ts', 'utf8');
  const start = source.indexOf('function mountElement(');
  const end = Math.min(...['\nconst snackbarScenes =', '\nfunction create('].map(marker => source.indexOf(marker, start)).filter(index => index >= 0));
  const functions = source.slice(start, end);
  const javascript = new Bun.Transpiler({ loader: 'ts' }).transformSync(functions);
  const host = Object.assign(new EventTarget(), { style: {}, showStopIndicator: false }) as unknown as HTMLElement & { showStopIndicator: boolean };
  const current = { ...initialComponentState('button'), selected: false };
  const posts: Record<string, unknown>[] = [];
  const timers: (() => void)[] = [];
  const mount = new Function('stage', 'elementStage', 'elementMeta', 'plannedElement', 'elementConfig', 'dividerFrame', 'post', 'clicked', 'current', 'setTimeout', `${javascript}\nreturn mountElement;`)(
    { firstElementChild: host }, elementStage, elementMeta, plannedElement, elementConfig, dividerFrame,
    (value: Record<string, unknown>) => posts.push(value), () => {}, current, (callback: () => void) => timers.push(callback),
  ) as Mount;
  return { host, current, posts, timers, mount };
}

describe('adopted stage lifetime', () => {
  test('the default linear progress applies its property-only stop indicator to the same SSR host', () => {
    const f = fixture();
    const mounted = f.mount('progress', initialComponentState('progress'), () => {}, () => {}, true);
    expect(mounted.element).toBe(f.host);
    expect(f.host.showStopIndicator).toBe(true);
  });

  test('a deferred selection is delivered while its element is live', () => {
    const f = fixture();
    const mounted = f.mount('button', initialComponentState('button'), () => {}, () => {}, true);
    mounted.ready();
    f.host.dispatchEvent(new CustomEvent('change', { detail: { selected: true } }));
    expect(f.posts).toHaveLength(0);
    expect(f.timers).toHaveLength(1);
    f.timers.forEach(callback => callback());
    expect(f.posts).toContainEqual({ type: 'md3:selected', selected: true });
    expect(f.current.selected).toBe(true);
  });

  test('destroy cancels an already deferred selection before the new stage receives it', () => {
    const f = fixture();
    const mounted = f.mount('button', initialComponentState('button'), () => {}, () => {}, true);
    mounted.ready();
    f.host.dispatchEvent(new CustomEvent('change', { detail: { selected: true } }));
    expect(f.timers).toHaveLength(1);
    mounted.destroy();
    f.timers.forEach(callback => callback());
    expect(f.posts).toHaveLength(0);
    expect(f.current.selected).toBe(false);
    f.host.dispatchEvent(new CustomEvent('change', { detail: { selected: true } }));
    expect(f.timers).toHaveLength(1);
  });
});

describe('explicit stage comparison gate', () => {
  test('a timed-out scenario is counted and later scenarios still run', async () => {
    const failures: string[] = [], visited: string[] = [];
    for (const scenario of ['fab compose', 'progress', 'divider dark']) {
      await checkStageScenario(scenario, async () => {
        visited.push(scenario);
        if (scenario === 'fab compose') throw new Error('TimeoutError: click timed out\ncall log');
      }, message => failures.push(message));
    }
    expect(visited).toEqual(['fab compose', 'progress', 'divider dark']);
    expect(failures).toEqual(['fab compose: TimeoutError: click timed out']);
  });
  test('an absent or invalid selection cannot silently pass', () => {
    for (const value of [undefined, '', ' ', 'not-a-component', 'progress,', 'progress,dialog']) expect(() => requestedStageElements(value)).toThrow();
    expect(requestedStageElements('1')).toContain('progress');
    expect(requestedStageElements('slider')).toEqual(['slider']);
    expect(requestedStageElements('progress, progress')).toEqual(['progress']);
  });

  test('changed pixels, a replaced adopted host and a missing counter all fail', () => {
    expect(MAX_STAGE_PIXEL_DIFFERENCE).toBe(0);
    expect(stageVisualProblems(0, 0)).toEqual([]);
    expect(stageVisualProblems(1, 0)).toHaveLength(1);
    expect(stageVisualProblems(0, 1)).toHaveLength(1);
    expect(stageVisualProblems(0, -1)).toHaveLength(1);
    expect(stageVisualProblems(Number.NaN, 0)).toHaveLength(1);
  });

  test('the draft comparison has an explicit runnable command and is absent from the general suite', () => {
    const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
    expect(scripts['test:stage-elements']).toBe('STAGE_ELEMENTS=1 bun scripts/check-stage-elements.ts');
    expect(scripts['test:browser']).not.toContain('check-stage-elements.ts');
  });
});
