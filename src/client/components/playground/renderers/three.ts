// A playground's side view in 3D (the owner, 2026-11-28). At rest a scene is the page's own flat layout: the
// server renders its items (render.ts), and nothing shows three.js. Asked to turn, three.js's CSS3D renderer
// takes each item from where it already is on screen (an orthographic camera, one CSS pixel per unit, so
// nothing moves), then turns each item on its own centre to show its side, every item's layers standing
// apart at their elevation: the stage at the back, the component in front, its own parts in front of that.
// Turned back, it hands the items to the flat layout again. It draws only while it turns. The items stay real
// components: sharp, themed, interactive, readable by assistive technology.
import { OrthographicCamera, Scene, MathUtils } from 'three';
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';

export interface SceneOptions {
  /**
   * How far the side view turns, in degrees (default 84): without perspective a layer seen exactly edge-on, at
   * 90°, has no width and vanishes; at 84° each layer shows a tenth of its width, a line thick enough to read.
   */
  side?: number;
  /** How far an item's first layer stands in front of its card in the side view, in CSS pixels (default 32); its parts stand half as far again. */
  explode?: number;
  /** How long a turn takes, in milliseconds (default 0: the view switches at once, the owner, 2026-11-28). */
  duration?: number;
}

export interface SceneHandle {
  /** Turns to the side view, or back to the flat page; resolves once it has turned. */
  setSide(side: boolean): Promise<void>;
  isSide(): boolean;
  destroy(): void;
}

// Material's emphasized easing, near enough for a turn.
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function mountScene(stage: HTMLElement, options: SceneOptions = {}): SceneHandle {
  const items = [...stage.querySelectorAll<HTMLElement>('[data-scene-item]')];
  const sideAngle = MathUtils.degToRad(options.side ?? 84);
  const explodeBy = options.explode ?? 32;
  const duration = options.duration ?? 0;

  // Built on the first turn, taken down once the scene is flat again.
  let three: { scene: Scene; camera: OrthographicCamera; renderer: CSS3DRenderer; slots: Comment[]; objects: { object: CSS3DObject; x: number }[] } | null = null;
  const draw = () => three && three.renderer.render(three.scene, three.camera);

  const build = () => {
    const box = stage.getBoundingClientRect();
    // The stage keeps its height while its items are out of the flat layout.
    stage.style.height = `${box.height}px`;
    const scene = new Scene();
    // No perspective (the owner, 2026-11-28): one unit is one CSS pixel at any depth, so the items stay exactly
    // where they are, and seen from the side each layer is a straight vertical line at its elevation.
    const camera = new OrthographicCamera(-box.width / 2, box.width / 2, box.height / 2, -box.height / 2, -10000, 10000);
    camera.position.set(0, 0, 1000);
    const renderer = new CSS3DRenderer();
    renderer.domElement.classList.add('playground__scene-3d');
    renderer.setSize(box.width, box.height);
    // Every item's place first: taking one out of the flat layout moves the others.
    const places = items.map(item => item.getBoundingClientRect());
    const slots: Comment[] = [];
    const objects: { object: CSS3DObject; x: number }[] = [];
    items.forEach((item, index) => {
      const rect = places[index]!;
      const slot = document.createComment('scene item');
      item.before(slot);
      slots.push(slot);
      const object = new CSS3DObject(item);
      objects.push({ object, x: rect.left + rect.width / 2 - (box.left + box.width / 2) });
      object.position.set(rect.left + rect.width / 2 - (box.left + box.width / 2), -(rect.top + rect.height / 2 - (box.top + box.height / 2)), 0);
      scene.add(object);
    });
    stage.append(renderer.domElement);
    stage.classList.add('is-3d');
    three = { scene, camera, renderer, slots, objects };
    draw();
  };
  const takeDown = () => {
    if (!three) return;
    // Each item back in its place in the flat layout, its 3D styles gone.
    three.slots.forEach((slot, index) => { const item = items[index]!; item.removeAttribute('style'); slot.replaceWith(item); });
    three.renderer.domElement.remove();
    stage.classList.remove('is-3d');
    stage.style.height = '';
    three = null;
  };

  // Each item's layers: its card, the card's children, their children (the page's own DOM; a component's shadow
  // parts stay together), set apart along z by `amount` (0 to 1).
  const layers = items.map(item => {
    const card = item.firstElementChild as HTMLElement | null;
    const first = card ? [...card.children] as HTMLElement[] : [];
    return { item, card, first, second: first.flatMap(child => [...child.children] as HTMLElement[]) };
  });
  const explode = (amount: number) => {
    const open = amount > 0;
    for (const { item, card, first, second } of layers) {
      item.style.transformStyle = open ? 'preserve-3d' : '';
      if (card) Object.assign(card.style, { transformStyle: open ? 'preserve-3d' : '', overflow: open ? 'visible' : '', contain: open ? 'none' : '' });
      // The `translate` property, not `transform`: a component that animates its own transform (a circular
      // progress indicator spins) keeps its motion and still stands at its elevation.
      for (const layer of first) Object.assign(layer.style, { transformStyle: open ? 'preserve-3d' : '', translate: open ? `0 0 ${amount * explodeBy}px` : '' });
      for (const layer of second) layer.style.translate = open ? `0 0 ${amount * explodeBy * 0.5}px` : '';
    }
  };

  let progress = 0;
  let side = false;
  let frame = 0;
  let settle: (() => void) | undefined;
  const setSide = (next: boolean) => new Promise<void>(done => {
    side = next;
    cancelAnimationFrame(frame);
    settle?.();
    settle = done;
    if (next && !three) build();
    const from = progress;
    const to = next ? 1 : 0;
    const began = performance.now();
    const span = Math.abs(to - from) * duration;
    const step = (time: number) => {
      const t = span ? Math.min(1, (time - began) / span) : 1;
      progress = from + (to - from) * ease(t);
      // Each item turns on its own centre, in its own place (the owner, 2026-11-28): its side and its layers
      // beside it, never across its neighbours'. Its layers' stack is centred on its place.
      if (three) for (const { object, x } of three.objects) {
        object.rotation.y = -progress * sideAngle;
        object.position.x = x + progress * explodeBy * 0.75;
      }
      explode(progress);
      draw();
      if (t < 1) { frame = requestAnimationFrame(step); return; }
      frame = 0;
      settle = undefined;
      if (!next) takeDown();
      done();
    };
    frame = requestAnimationFrame(step);
  });

  const sizer = new ResizeObserver(() => {
    if (!three) return;
    const box = stage.getBoundingClientRect();
    Object.assign(three.camera, { left: -box.width / 2, right: box.width / 2, top: box.height / 2, bottom: -box.height / 2 });
    three.camera.updateProjectionMatrix();
    three.renderer.setSize(box.width, box.height);
    draw();
  });
  sizer.observe(stage);

  return {
    setSide,
    isSide: () => side,
    destroy() {
      cancelAnimationFrame(frame);
      settle?.();
      sizer.disconnect();
      explode(0);
      takeDown();
    },
  };
}
