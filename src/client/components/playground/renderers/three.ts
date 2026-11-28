// A playground in 3D (the owner, 2026-11-28): its items, real components, placed in space with three.js's CSS3D
// renderer, so they stay sharp, themed, interactive and readable by assistive technology (a WebGL texture would
// be none of these). The server renders the items flat (render.ts): that is the first paint, the fallback, and
// what stays with reduced motion. Each item says where it sits: data-at="x y z" in CSS pixels from the scene's
// centre, data-turn="x y z" in degrees, data-float its drift's amplitude.
//
// The scene drifts gently and turns towards the pointer; it runs only while it is on screen and the tab is
// shown, at most 60 frames a second, and stops with reduced motion.
import { PerspectiveCamera, Scene, MathUtils } from 'three';
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';

export interface SceneOptions {
  /** How far a drag or the arrow keys turn the scene, at most, in degrees (default 90 around y, 35 around x). */
  maxTurn?: { y: number; x: number };
  /** How far the layers of an item stand apart at a quarter turn, in CSS pixels (default 72). */
  explode?: number;
  /** The camera's distance from the scene's centre, in CSS pixels (default 1250). */
  distance?: number;
  /** How far the scene turns towards the pointer, in degrees (default 6). */
  follow?: number;
}

export interface SceneHandle { destroy(): void }

const numbers = (value: string | undefined, count: number) => {
  const parts = (value ?? '').trim().split(/\s+/).map(Number).filter(Number.isFinite);
  return Array.from({ length: count }, (_, index) => parts[index] ?? 0);
};

export function mountScene(stage: HTMLElement, options: SceneOptions = {}): SceneHandle {
  const items = [...stage.querySelectorAll<HTMLElement>('[data-scene-item]')];
  const distance = options.distance ?? 1250;
  const follow = MathUtils.degToRad(options.follow ?? 6);
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 1, 5000);
  camera.position.set(0, 0, distance);
  const renderer = new CSS3DRenderer();
  renderer.domElement.classList.add('playground__scene-3d');
  const objects = items.map((item, index) => {
    const [x, y, z] = numbers(item.dataset.at, 3);
    const [rx, ry, rz] = numbers(item.dataset.turn, 3).map(MathUtils.degToRad);
    const object = new CSS3DObject(item);
    object.position.set(x, -y, z);
    object.rotation.set(rx, ry, rz);
    scene.add(object);
    return { object, y: -y, float: Number(item.dataset.float ?? 8), phase: index * 1.7 };
  });
  stage.append(renderer.domElement);
  stage.classList.add('is-3d');

  const resize = () => {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  };
  const sizer = new ResizeObserver(resize);
  sizer.observe(stage);
  resize();

  // Where the pointer is over the stage, -1 to 1, eased towards.
  const target = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  const onPointer = (event: PointerEvent) => {
    const box = stage.getBoundingClientRect();
    target.x = ((event.clientX - box.left) / box.width) * 2 - 1;
    target.y = ((event.clientY - box.top) / box.height) * 2 - 1;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  // Turning the scene (the owner, 2026-11-28): a drag anywhere on it, or the arrow keys with it focused, turns it
  // up to a quarter turn to see its items from the side; Home turns it back. A press that does not move stays a
  // click on the component under it. The further it turns, the further each item's layers stand apart: the
  // stage at the back, the component in front of it, its own parts in front of that (explode).
  const maxTurn = { y: MathUtils.degToRad(options.maxTurn?.y ?? 90), x: MathUtils.degToRad(options.maxTurn?.x ?? 35) };
  const turn = { x: 0, y: 0 };
  const turned = { x: 0, y: 0 };
  let drag: { id: number; x: number; y: number; from: { x: number; y: number }; moving: boolean } | null = null;
  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, from: { ...turn }, moving: false };
  };
  const onMove = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moving) {
      if (Math.hypot(dx, dy) < 6) return;
      drag.moving = true;
      stage.setPointerCapture(event.pointerId);
      stage.classList.add('is-turning');
    }
    const box = stage.getBoundingClientRect();
    turn.y = MathUtils.clamp(drag.from.y + (dx / box.width) * Math.PI, -maxTurn.y, maxTurn.y);
    turn.x = MathUtils.clamp(drag.from.x + (dy / box.height) * Math.PI * 0.6, -maxTurn.x, maxTurn.x);
    start();
  };
  const onUp = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (drag.moving) {
      stage.releasePointerCapture(event.pointerId);
      // The drag was a turn, not a click on what it started on.
      const swallow = (click: Event) => { click.stopPropagation(); click.preventDefault(); };
      stage.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => stage.removeEventListener('click', swallow, { capture: true }), 0);
    }
    stage.classList.remove('is-turning');
    drag = null;
  };
  const STEP = MathUtils.degToRad(15);
  const onKey = (event: KeyboardEvent) => {
    if (event.target !== stage) return;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => { turn.y = Math.max(-maxTurn.y, turn.y - STEP); },
      ArrowRight: () => { turn.y = Math.min(maxTurn.y, turn.y + STEP); },
      ArrowUp: () => { turn.x = Math.max(-maxTurn.x, turn.x - STEP); },
      ArrowDown: () => { turn.x = Math.min(maxTurn.x, turn.x + STEP); },
      Home: () => { turn.x = 0; turn.y = 0; },
    };
    const act = keys[event.key];
    if (!act) return;
    event.preventDefault();
    act();
    start();
  };
  stage.tabIndex = 0;
  stage.setAttribute('aria-roledescription', '3D scene');
  stage.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown Home');
  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', onUp);
  stage.addEventListener('keydown', onKey);

  // The layers of each item: its card, the card's children, their children (the page's own DOM; a component's
  // shadow parts stay together). Set apart along z as the scene turns.
  const explodeBy = options.explode ?? 72;
  const layers = items.map(item => {
    const card = item.firstElementChild as HTMLElement | null;
    const first = card ? [...card.children] as HTMLElement[] : [];
    const second = first.flatMap(child => [...child.children] as HTMLElement[]);
    return { item, card, first, second };
  });
  let exploded = -1;
  const explode = (amount: number) => {
    const rounded = Math.round(amount * 100) / 100;
    if (rounded === exploded) return;
    exploded = rounded;
    for (const { item, card, first, second } of layers) {
      const open = rounded > 0;
      item.style.transformStyle = open ? 'preserve-3d' : '';
      if (card) Object.assign(card.style, { transformStyle: open ? 'preserve-3d' : '', overflow: open ? 'visible' : '', contain: open ? 'none' : '' });
      for (const layer of first) Object.assign(layer.style, { transformStyle: open ? 'preserve-3d' : '', transform: open ? `translateZ(${rounded * explodeBy}px)` : '' });
      for (const layer of second) layer.style.transform = open ? `translateZ(${rounded * explodeBy * 0.5}px)` : '';
    }
  };

  let frame = 0;
  let visible = false;
  let last = 0;
  const draw = (time: number) => {
    frame = 0;
    if (!visible || document.hidden) return;
    frame = requestAnimationFrame(draw);
    if (time - last < 1000 / 60 - 1) return;
    last = time;
    eased.x += (target.x - eased.x) * 0.05;
    eased.y += (target.y - eased.y) * 0.05;
    turned.x += (turn.x - turned.x) * 0.15;
    turned.y += (turn.y - turned.y) * 0.15;
    scene.rotation.y = turned.y + eased.x * follow;
    scene.rotation.x = turned.x + eased.y * follow * 0.6;
    explode(Math.min(1, Math.max(Math.abs(turned.y) / (Math.PI / 2), Math.abs(turned.x) / (Math.PI / 2))));
    for (const { object, y, float, phase } of objects) object.position.y = y + Math.sin(time / 1400 + phase) * float;
    renderer.render(scene, camera);
  };
  const start = () => { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw); };
  const watcher = new IntersectionObserver(entries => { visible = entries.some(entry => entry.isIntersecting); start(); });
  watcher.observe(stage);
  const onVisibility = () => start();
  document.addEventListener('visibilitychange', onVisibility);
  renderer.render(scene, camera);

  return {
    destroy() {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sizer.disconnect();
      window.removeEventListener('pointermove', onPointer);
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointercancel', onUp);
      stage.removeEventListener('keydown', onKey);
      explode(0);
      document.removeEventListener('visibilitychange', onVisibility);
      // The items go back to the flat scene the server rendered.
      const flat = stage.querySelector('.playground__scene');
      for (const item of items) flat?.append(item);
      renderer.domElement.remove();
      stage.classList.remove('is-3d');
    },
  };
}
