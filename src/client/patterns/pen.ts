// The part of a canvas's 2D context the flat patterns draw with (m3.ts, shapes.ts), written out as SVG
// instead of pixels, so the same drawing code runs on the server and in the browser (the owner, 2026-12-19: the
// patterns rendered on the server). Each fill is one element, in the order drawn; arcs and ellipses are cubic
// curves; a transform is applied to the points, which an affine map keeps exact for lines and curves.

type Matrix = [number, number, number, number, number, number];
type Point = [number, number];

/** What a pattern draws with: a canvas's calls, as far as the patterns use them. */
export interface Pen {
  fillStyle: string;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  rotate(angle: number): void;
  scale(x: number, y: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void;
  arc(x: number, y: number, radius: number, start: number, end: number, anticlockwise?: boolean): void;
  ellipse(x: number, y: number, rx: number, ry: number, rotation: number, start: number, end: number, anticlockwise?: boolean): void;
  closePath(): void;
  fill(): void;
  fillRect(x: number, y: number, width: number, height: number): void;
  roundRect(x: number, y: number, width: number, height: number, radius: number): void;
}

const TAU = Math.PI * 2;
const n = (value: number) => String(Math.round(value * 10) / 10);

export class SvgPen implements Pen {
  fillStyle = '#000';
  private matrix: Matrix = [1, 0, 0, 1, 0, 0];
  private stack: { matrix: Matrix; fillStyle: string }[] = [];
  private d: string[] = [];
  private current: Point | null = null;
  private start: Point | null = null;
  /** The path is one whole circle, nothing else: drawn as a <circle>. */
  private circle: { x: number; y: number; r: number } | null = null;
  /** The path is one rounded rectangle, nothing else, under a map that only moves and scales: drawn as a <rect>. */
  private rect: { x: number; y: number; width: number; height: number; r: number } | null = null;
  private parts: string[] = [];
  private lastFill = '';
  /** The tiles the drawing repeats (repeat), each drawn once and used where it repeats. */
  private defs: string[] = [];

  constructor(readonly width: number, readonly height: number) {}

  private map(x: number, y: number): Point {
    const [a, b, c, d, e, f] = this.matrix;
    return [a * x + c * y + e, b * x + d * y + f];
  }

  save() { this.stack.push({ matrix: [...this.matrix], fillStyle: this.fillStyle }); }
  restore() { const top = this.stack.pop(); if (top) { this.matrix = top.matrix; this.fillStyle = top.fillStyle; } }
  translate(x: number, y: number) { const [a, b, c, d, e, f] = this.matrix; this.matrix = [a, b, c, d, a * x + c * y + e, b * x + d * y + f]; }
  scale(x: number, y: number) { const [a, b, c, d, e, f] = this.matrix; this.matrix = [a * x, b * x, c * y, d * y, e, f]; }
  rotate(angle: number) {
    const [a, b, c, d, e, f] = this.matrix, cos = Math.cos(angle), sin = Math.sin(angle);
    this.matrix = [a * cos + c * sin, b * cos + d * sin, c * cos - a * sin, d * cos - b * sin, e, f];
  }

  beginPath() { this.d = []; this.current = null; this.start = null; this.circle = null; this.rect = null; }
  moveTo(x: number, y: number) {
    const p = this.map(x, y);
    this.d.push(`M${n(p[0])} ${n(p[1])}`); this.current = this.start = [x, y]; this.circle = null;
  }
  lineTo(x: number, y: number) {
    if (!this.current) return this.moveTo(x, y);
    const p = this.map(x, y);
    this.d.push(`L${n(p[0])} ${n(p[1])}`); this.current = [x, y]; this.circle = null;
  }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number) {
    if (!this.current) this.moveTo(cx, cy);
    const c = this.map(cx, cy), p = this.map(x, y);
    this.d.push(`Q${n(c[0])} ${n(c[1])} ${n(p[0])} ${n(p[1])}`); this.current = [x, y]; this.circle = null;
  }
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number) {
    if (!this.current) this.moveTo(c1x, c1y);
    const c1 = this.map(c1x, c1y), c2 = this.map(c2x, c2y), p = this.map(x, y);
    this.d.push(`C${n(c1[0])} ${n(c1[1])} ${n(c2[0])} ${n(c2[1])} ${n(p[0])} ${n(p[1])}`); this.current = [x, y]; this.circle = null;
  }
  arc(x: number, y: number, radius: number, start: number, end: number, anticlockwise = false) {
    this.ellipse(x, y, radius, radius, 0, start, end, anticlockwise);
  }
  ellipse(x: number, y: number, rx: number, ry: number, rotation: number, start: number, end: number, anticlockwise = false) {
    // The canvas's sweep: a whole turn or more draws the whole ellipse; less, the way round it is asked.
    let sweep = anticlockwise ? start - end : end - start;
    sweep = sweep >= TAU ? TAU : ((sweep % TAU) + TAU) % TAU;
    if (anticlockwise) sweep = -sweep;
    const whole = Math.abs(sweep) >= TAU - 1e-9, empty = !this.d.length;
    const cos = Math.cos(rotation), sin = Math.sin(rotation);
    const at = (t: number): Point => [x + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin, y + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos];
    const tangent = (t: number): Point => [-rx * Math.sin(t) * cos - ry * Math.cos(t) * sin, -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos];
    const first = at(start);
    if (this.current) this.lineTo(...first); else this.moveTo(...first);
    const steps = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9)), step = sweep / steps, k = 4 / 3 * Math.tan(step / 4);
    for (let i = 0; i < steps; i++) {
      const a = start + i * step, b = a + step, p0 = at(a), p3 = at(b), t0 = tangent(a), t3 = tangent(b);
      this.bezierCurveTo(p0[0] + k * t0[0], p0[1] + k * t0[1], p3[0] - k * t3[0], p3[1] - k * t3[1], p3[0], p3[1]);
    }
    // One whole circle under a map that keeps circles round: a <circle>, a fraction of the markup.
    const [a, b, c, d] = this.matrix, sx = Math.hypot(a, b);
    if (empty && whole && Math.abs(rx - ry) < 1e-9 && Math.abs(sx - Math.hypot(c, d)) < 1e-9 && Math.abs(a * c + b * d) < 1e-9) {
      const centre = this.map(x, y);
      this.circle = { x: centre[0], y: centre[1], r: rx * sx };
    }
  }
  closePath() { if (this.current && this.start) { this.d.push('Z'); this.current = this.start; } }
  roundRect(x: number, y: number, width: number, height: number, radius: number) {
    const empty = !this.d.length, r = Math.min(radius, width / 2, height / 2), q = Math.PI / 2;
    this.moveTo(x + r, y);
    this.arc(x + width - r, y + r, r, -q, 0);
    this.arc(x + width - r, y + height - r, r, 0, q);
    this.arc(x + r, y + height - r, r, q, 2 * q);
    this.arc(x + r, y + r, r, 2 * q, 3 * q);
    this.closePath();
    // Alone in its path and only moved and scaled the same both ways: a <rect>, a fraction of the markup.
    const [a, b, c, d] = this.matrix;
    if (empty && b === 0 && c === 0 && a > 0 && Math.abs(a - d) < 1e-9) {
      const [px, py] = this.map(x, y);
      this.rect = { x: px, y: py, width: width * a, height: height * a, r: r * a };
    }
  }

  private emit(element: string) {
    if (this.fillStyle !== this.lastFill) {
      if (this.lastFill) this.parts.push('</g>');
      this.parts.push(`<g style="fill:${this.fillStyle.replace(/"/g, '&quot;')}">`);
      this.lastFill = this.fillStyle;
    }
    this.parts.push(element);
  }
  fill() {
    if (this.rect) this.emit(`<rect x="${n(this.rect.x)}" y="${n(this.rect.y)}" width="${n(this.rect.width)}" height="${n(this.rect.height)}" rx="${n(this.rect.r)}"/>`);
    else if (this.circle) this.emit(`<circle cx="${n(this.circle.x)}" cy="${n(this.circle.y)}" r="${n(this.circle.r)}"/>`);
    else if (this.d.length) this.emit(`<path d="${this.d.join('')}"/>`);
  }
  fillRect(x: number, y: number, width: number, height: number) {
    const corners = [this.map(x, y), this.map(x + width, y), this.map(x + width, y + height), this.map(x, y + height)];
    this.emit(`<path d="M${corners.map(([px, py]) => `${n(px)} ${n(py)}`).join('L')}Z"/>`);
  }

  /**
   * Fills the whole drawing with a tile, repeated: `draw` draws the tile in [0, width] × [0, height] (what crosses its
   * edges is cut there, so a seamless tile draws its edge motifs on both sides), under the current transform. Written
   * once as an SVG <pattern>, named by what it holds, so a page renders the same on every request.
   */
  repeat(width: number, height: number, draw: (pen: SvgPen) => void) {
    const [a, b, c, d, e, f] = this.matrix;
    const outer = { parts: this.parts, lastFill: this.lastFill, stack: this.stack, fillStyle: this.fillStyle };
    this.parts = []; this.lastFill = ''; this.stack = []; this.matrix = [1, 0, 0, 1, 0, 0];
    draw(this);
    const body = this.parts.join('') + (this.lastFill ? '</g>' : '');
    Object.assign(this, outer);
    this.matrix = [a, b, c, d, e, f];
    let hash = 2166136261;
    const key = `${width}x${height}:${body}`;
    for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
    const id = `mtrl-tile-${(hash >>> 0).toString(36)}`;
    const m = (value: number) => String(Math.round(value * 1000) / 1000);
    // The copies are not cut at the tile's edges: what one draws past them lies over the copy before, which draws the
    // same there, so no hairline shows where two copies meet (as one does between <pattern> tiles, or cut copies, at
    // most sizes). `draw` must draw only whole shapes past the edges, in the order the tile has them.
    this.defs.push(`<g id="${id}">${body}</g>`);
    // The copies that cover the drawing, found in the tile's own space (the drawing's map undone).
    const det = a * d - b * c;
    const corners = [[0, 0], [this.width, 0], [0, this.height], [this.width, this.height]].map(([x, y]) => [(d * (x! - e) - c * (y! - f)) / det, (a * (y! - f) - b * (x! - e)) / det] as const);
    const xs = corners.map(([x]) => x), ys = corners.map(([, y]) => y);
    const uses: string[] = [];
    for (let j = Math.floor(Math.min(...ys) / height); j * height < Math.max(...ys); j++)
      for (let i = Math.floor(Math.min(...xs) / width); i * width < Math.max(...xs); i++)
        uses.push(`<use href="#${id}"${i ? ` x="${m(i * width)}"` : ''}${j ? ` y="${m(j * height)}"` : ''}/>`);
    if (this.lastFill) { this.parts.push('</g>'); this.lastFill = ''; }
    const identity = a === 1 && b === 0 && c === 0 && d === 1 && e === 0 && f === 0;
    this.parts.push(identity ? uses.join('') : `<g transform="matrix(${[a, b, c, d, e, f].map(m).join(' ')})">${uses.join('')}</g>`);
  }

  /** The drawing: an SVG that covers its tile, cut at the sides it overflows (as a background image would be). */
  svg(style = ''): string {
    const body = (this.defs.length ? `<defs>${this.defs.join('')}</defs>` : '') + this.parts.join('') + (this.lastFill ? '</g>' : '');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(this.width)} ${n(this.height)}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" class="mtrl-pattern__svg"${style ? ` style="${style.replace(/"/g, '&quot;')}"` : ''}>${body}</svg>`;
  }
}

/** Zooms a pen (an SvgPen or a canvas's context) on the centre of a width × height drawing: in above 1, out below. */
export function zoomPen(pen: Pen, width: number, height: number, scale: number): void {
  if (scale === 1) return;
  pen.translate(width / 2, height / 2);
  pen.scale(scale, scale);
  pen.translate(-width / 2, -height / 2);
}
