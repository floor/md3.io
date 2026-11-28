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
    scene.rotation.y = eased.x * follow;
    scene.rotation.x = eased.y * follow * 0.6;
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
      document.removeEventListener('visibilitychange', onVisibility);
      // The items go back to the flat scene the server rendered.
      const flat = stage.querySelector('.playground__scene');
      for (const item of items) flat?.append(item);
      renderer.domElement.remove();
      stage.classList.remove('is-3d');
    },
  };
}
