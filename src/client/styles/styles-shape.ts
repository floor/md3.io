// Styles › Shape (src/server/shape-page.ts draws it): the tiles' shapes that morph back and
// forth while on screen, the 2.5D tile's layers under the pointer, and the material
// elements in the tiles, upgraded so they respond. Under reduced motion nothing moves.
import type { MaterialShapeName, RadialProfile } from 'material/core/shapes';
import { morphPath, shapeProfile } from '../../shared/shape-library';
import type { PageLifecycle } from '../page-lifecycle';

const profiles = new Map<MaterialShapeName, RadialProfile>();
const profile = (name: MaterialShapeName) => { let p = profiles.get(name); if (!p) profiles.set(name, p = shapeProfile(name)); return p; };

/** A spring from 0 to 1: expressive overshoots a little, standard settles without it. */
function spring(scheme: string, step: (t: number) => void, done: () => void): () => void {
  const expressive = scheme !== 'standard';
  const stiffness = expressive ? 380 : 700;
  const damping = 2 * (expressive ? 0.6 : 0.95) * Math.sqrt(stiffness);
  let x = 0, v = 0, last = performance.now(), frame = 0;
  const tick = (now: number) => {
    let dt = Math.min(0.064, (now - last) / 1000);
    last = now;
    while (dt > 0) { const h = Math.min(dt, 1 / 240); v += (-stiffness * (x - 1) - damping * v) * h; x += v * h; dt -= h; }
    if (Math.abs(x - 1) < 0.001 && Math.abs(v) < 0.01) { step(1); done(); return; }
    step(x);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

export function setupShape(content: HTMLElement, life: PageLifecycle) {
  const root = content.querySelector<HTMLElement>('[data-shape-page]');
  if (!root) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  if (root.querySelector('m-loading-indicator, m-button-group, m-fab, m-switch, m-slider, m-chips, m-text-field, m-button')) void Promise.all([
    import('material/elements/css/card'), import('material/elements/css/slider'), import('material/elements/css/button'),
    import('material/elements/css/button-group'), import('material/elements/css/chips'), import('material/elements/css/loading-indicator'),
    import('material/elements/css/fab'), import('material/elements/css/switch'), import('material/elements/css/text-field'), import('material/elements'),
  ]).then(modules => {
    if (!life.active) return;
    const m = modules.at(-1) as typeof import('material/elements');
    m.defineCard(); m.defineSlider(); m.defineButton(); m.defineButtonGroup(); m.defineChips();
    m.defineLoadingIndicator(); m.defineFab(); m.defineSwitch(); m.defineTextField();
  });

  // Morph loops: each shape goes to its pair and back, with a pause at each end, while on screen.
  for (const path of root.querySelectorAll<SVGPathElement>('path[data-morph-loop]')) {
    const [a, b] = path.dataset.morphLoop!.split(' ') as [MaterialShapeName, MaterialShapeName];
    const scheme = path.dataset.scheme ?? 'expressive';
    let forward = true, visible = false, timer = 0, stop = () => {};
    const run = () => {
      if (!visible || reduced.matches) return;
      const [from, to] = forward ? [profile(a), profile(b)] : [profile(b), profile(a)];
      stop = spring(scheme, t => path.setAttribute('d', morphPath(from, to, t)), () => { forward = !forward; timer = window.setTimeout(run, 1100); });
    };
    const observer = life.observer(new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      clearTimeout(timer); stop();
      if (visible) timer = window.setTimeout(run, 500);
    }));
    observer.observe(path.closest('.shape-tile__stage, .shape-media') ?? path);
    life.add(() => { clearTimeout(timer); stop(); });
  }

  // 2.5D: the layers move by their depth under the pointer.
  for (const figure of root.querySelectorAll<HTMLElement>('[data-depth-figure]')) {
    life.events(figure).addEventListener('pointermove', (event: PointerEvent) => {
      if (reduced.matches) return;
      const box = figure.getBoundingClientRect();
      figure.style.setProperty('--px', ((event.clientX - box.left) / box.width * 2 - 1).toFixed(3));
      figure.style.setProperty('--py', ((event.clientY - box.top) / box.height * 2 - 1).toFixed(3));
    });
    life.events(figure).addEventListener('pointerleave', () => { figure.style.setProperty('--px', '0'); figure.style.setProperty('--py', '0'); });
  }
}
