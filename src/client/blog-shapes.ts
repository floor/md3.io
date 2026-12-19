// The Blog's art tile (the owner, 2026-12-19: "another canvas visual effect, not the waves"): Material 3
// Expressive shapes, material's own (material/core/shapes), scattered over the tile in the theme's colours and
// turning slowly. A post's own art stands over them. Still for reduced motion, paused while hidden or off screen.
import { materialShape, type MaterialShapeName } from 'material/core/shapes';

const NAMES: MaterialShapeName[] = ['cookie9Sided', 'flower', 'clover4Leaf', 'pill', 'softBurst', 'sunny', 'gem', 'cookie4Sided', 'puffy', 'arch', 'clover8Leaf', 'heart', 'pentagon', 'oval'];
const ROLES = ['primary', 'secondary', 'tertiary', 'primary-container', 'secondary-container', 'tertiary-container', 'inverse-primary'];

/** A shape's outline as a Path2D in the unit square, centred on (0, 0). */
const paths = new Map<MaterialShapeName, Path2D>();
const pathOf = (name: MaterialShapeName): Path2D => {
  let path = paths.get(name);
  if (!path) {
    path = new Path2D();
    const cubics = materialShape(name).cubics;
    path.moveTo(cubics[0]![0] - 0.5, cubics[0]![1] - 0.5);
    for (const c of cubics) path.bezierCurveTo(c[2] - 0.5, c[3] - 0.5, c[4] - 0.5, c[5] - 0.5, c[6] - 0.5, c[7] - 0.5);
    path.closePath();
    paths.set(name, path);
  }
  return path;
};

interface Piece { name: MaterialShapeName; x: number; y: number; size: number; angle: number; spin: number; role: string }

/** Pieces on a jittered grid, so they spread over the tile without piling up: a new layout on each visit. */
function layout(width: number, height: number): Piece[] {
  const cell = Math.max(96, Math.min(width, height) / 3);
  const columns = Math.max(2, Math.round(width / cell)), rows = Math.max(2, Math.round(height / cell));
  const pieces: Piece[] = [];
  const names = [...NAMES].sort(() => Math.random() - 0.5);
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const w = width / columns, h = height / rows;
    const size = Math.min(w, h) * (0.55 + Math.random() * 0.6);
    pieces.push({
      name: names[pieces.length % names.length]!,
      x: (column + 0.5) * w + (Math.random() - 0.5) * w * 0.35,
      y: (row + 0.5) * h + (Math.random() - 0.5) * h * 0.35,
      size, angle: Math.random() * Math.PI * 2,
      // A turn in 40 to 90 seconds, either way.
      spin: (Math.random() < 0.5 ? -1 : 1) * (Math.PI * 2) / (40_000 + Math.random() * 50_000),
      role: ROLES[Math.floor(Math.random() * ROLES.length)]!,
    });
  }
  return pieces;
}

/** Draws the shapes in the tile, under whatever it holds. Returns a cleanup. */
export function drawShapes(tile: HTMLElement): () => void {
  const canvas = document.createElement('canvas');
  canvas.className = 'blog-shapes';
  canvas.setAttribute('aria-hidden', 'true');
  tile.prepend(canvas);
  const context = canvas.getContext('2d');
  if (!context) return () => canvas.remove();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let pieces: Piece[] = [], colours = new Map<string, string>(), background = '';
  let frame = 0, last = performance.now(), visible = true;

  const read = () => {
    const style = getComputedStyle(tile);
    background = style.getPropertyValue('--mtrl-sys-color-surface-container').trim() || style.backgroundColor;
    colours = new Map(ROLES.map(role => [role, style.getPropertyValue(`--mtrl-sys-color-${role}`).trim() || '#888']));
  };
  const size = () => {
    const ratio = Math.min(2, devicePixelRatio || 1);
    const { width, height } = tile.getBoundingClientRect();
    if (!width || !height) return;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!pieces.length) pieces = layout(width, height);
    paint();
  };
  const paint = () => {
    const { width, height } = canvas;
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    context.restore();
    for (const piece of pieces) {
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.angle);
      context.scale(piece.size, piece.size);
      context.fillStyle = colours.get(piece.role)!;
      context.fill(pathOf(piece.name));
      context.restore();
    }
  };
  const tick = (now: number) => {
    frame = 0;
    const elapsed = Math.min(64, now - last);
    last = now;
    for (const piece of pieces) piece.angle += piece.spin * elapsed;
    paint();
    schedule();
  };
  const schedule = () => { if (!frame && visible && !still.matches && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  const stop = () => { cancelAnimationFrame(frame); frame = 0; };

  read();
  size();
  schedule();
  const resize = new ResizeObserver(() => size());
  resize.observe(tile);
  const seen = new IntersectionObserver(([entry]) => { visible = !!entry?.isIntersecting; if (visible) schedule(); else stop(); });
  seen.observe(tile);
  // The theme or the mode changed: its colours again.
  const theme = new MutationObserver(() => { read(); paint(); });
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-site-theme', 'data-theme-color', 'data-theme-style', 'data-theme-contrast', 'data-theme-mode'] });
  const onVisibility = () => (document.hidden ? stop() : schedule());
  document.addEventListener('visibilitychange', onVisibility);
  still.addEventListener('change', schedule);
  return () => {
    stop(); resize.disconnect(); seen.disconnect(); theme.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    still.removeEventListener('change', schedule);
    canvas.remove();
  };
}
