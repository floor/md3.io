// The pattern playground (src/server/pattern-playground.ts): as a control moves, the tile is drawn again from the new
// attributes, the markup follows, and the address keeps them, so a link opens the same pattern.
import type { PageLifecycle } from './page-lifecycle';
import { replacePageURL } from './page-lifecycle';
import { drawPattern } from './pattern-draw';
import { copy } from './styles-panel';
import { attributesFromState, defaultSeed, presetLayers, tileMarkup, type PatternState, type PlaygroundGroup } from '../shared/pattern-state';

type Valued = HTMLElement & { value: string | number; checked?: boolean };

export function setupPatternPlayground(content: HTMLElement, life: PageLifecycle) {
  const root = content.querySelector<HTMLElement>('[data-pattern-playground]');
  if (!root) return;
  const groups = JSON.parse(root.dataset.groups ?? '[]') as PlaygroundGroup[];
  const form = root.querySelector<HTMLFormElement>('form')!;
  const stage = root.querySelector<HTMLElement>('.pattern-playground__stage')!;
  const code = root.querySelector<HTMLElement>('[data-pattern-code]')!;
  const control = (name: string) => form.querySelector<Valued>(`[name="${name}"]`);
  const value = (name: string) => String(control(name)?.value ?? '');
  const group = () => groups.find(item => item.slug === value('group')) ?? groups[0]!;
  const kindBase = () => { const current = group(); return (current.kinds.find(kind => kind.id === value(`kind-${current.slug}`)) ?? current.kinds[0]!).base; };
  // The seed follows the kind until the person writes one or asks for a new one.
  let ownSeed = control('seed')?.getAttribute('value') !== defaultSeed(kindBase());

  const read = (): PatternState => {
    const current = group();
    return {
      group: current.slug, kind: value(`kind-${current.slug}`), preset: Number(value(`preset-${current.slug}`)) || 0, seed: value('seed'),
      waves: Number(value('waves')), depth: Number(value('depth')), points: Number(value('points')), amplitude: Number(value('amplitude')),
      gradient: control('gradient')?.checked === true, density: Number(value('density')) || 1,
    };
  };

  let cleanup: (() => void) | undefined;
  let frame = 0;
  const draw = () => {
    frame = 0;
    const attributes = attributesFromState(groups, read());
    cleanup?.();
    const tile = document.createElement('div');
    tile.className = 'page-hero__art pattern-art';
    tile.setAttribute('aria-hidden', 'true');
    for (const [key, text] of Object.entries(attributes)) tile.dataset[key] = text;
    stage.replaceChildren(tile);
    cleanup = drawPattern(tile);
    code.textContent = tileMarkup(attributes);
    replacePageURL(`${location.pathname}?${new URLSearchParams(attributes)}`);
  };
  // A 3D scene takes a moment to draw: one draw per frame while a slider moves.
  const redraw = () => { if (!frame) frame = requestAnimationFrame(draw); };
  life.add(() => { cancelAnimationFrame(frame); cleanup?.(); });

  const set = (name: string, next: string | number | boolean) => {
    const element = control(name);
    if (!element) return;
    if (typeof next === 'boolean') element.checked = next; else element.value = typeof element.value === 'number' ? Number(next) : String(next);
  };
  const showGroup = () => {
    const slug = group().slug;
    for (const block of root.querySelectorAll<HTMLElement>('[data-group]')) block.hidden = block.dataset.group !== slug;
    for (const block of root.querySelectorAll<HTMLElement>('[data-params]')) block.hidden = block.dataset.params !== slug;
  };
  const followKind = () => { if (!ownSeed) set('seed', defaultSeed(kindBase())); };
  // A preset sets the Layers sliders it names (Calm, Busy…), the defaults for the rest.
  const applyPreset = () => {
    const current = group();
    if (current.slug !== 'layers') return;
    const layers = presetLayers(current.presets[Number(value(`preset-${current.slug}`)) || 0]);
    for (const [name, next] of Object.entries(layers)) set(name, next);
  };

  form.addEventListener('submit', event => event.preventDefault());
  const onChange = (event: Event) => {
    const name = (event.target as Element | null)?.getAttribute?.('name') ?? '';
    if (name === 'group') { showGroup(); followKind(); applyPreset(); }
    else if (name.startsWith('kind-')) followKind();
    else if (name.startsWith('preset-')) applyPreset();
    else if (name === 'seed') ownSeed = value('seed') !== '' && value('seed') !== defaultSeed(kindBase());
    redraw();
  };
  life.events(form).addEventListener('change', onChange);
  life.events(form).addEventListener('input', onChange);
  life.events(root).addEventListener('click', async event => {
    const target = event.target as Element | null;
    if (target?.closest('[data-pattern-shuffle]')) {
      ownSeed = true;
      set('seed', Math.random().toString(36).slice(2, 8));
      redraw();
    } else if (target?.closest('[data-pattern-copy]')) {
      await copy(code.textContent ?? '', 'The markup');
    }
  });
}
