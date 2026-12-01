const RADIUS = 12;
const GAP = 6;
const PITCH = 2 * RADIUS + 4;
const ROW_SLOP = 12;

type Mark = { number: number; x: number; y: number; edge?: 'below' | 'side' | 'above' };
type Figure = { box: DOMRect; caption: DOMRect; targets: DOMRect[]; direction: 1 | -1 };
type Layout = { marks: Mark[]; below?: boolean; gutter?: boolean };
const middle = (box: DOMRect) => box.top + box.height / 2;
const intersects = (a: DOMRect, b: DOMRect) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5
  && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
const markBox = ({ x, y }: Mark) => new DOMRect(x - RADIUS, y - RADIUS, 2 * RADIUS, 2 * RADIUS);

function readingOrder(marks: readonly Mark[], direction: Figure['direction']): boolean {
  return marks.every(a => marks.every(b => b.number <= a.number || Math.abs(b.y - a.y) >= ROW_SLOP || (b.x - a.x) * direction > 0));
}

/** These are the old positions, including the space beside a vertically stacked control. */
function original({ targets, direction }: Figure): Mark[] {
  const tops = targets.map(box => box.top);
  const stacked = Math.max(...tops) - Math.min(...tops) > 24;
  return targets.map((box, at) => ({
    number: at + 1,
    x: stacked ? direction === 1 ? box.left - 24 : box.right + 24 : box.left + box.width / 2,
    y: stacked ? middle(box) : box.top - 24,
  }));
}

/** Rectangles for visible ink and controls, through the flattened tree. */
function protectedRects(figure: HTMLElement, controls: string, local: (box: DOMRect) => DOMRect): DOMRect[] {
  const boxes: DOMRect[] = [];
  const visit = (node: Node) => {
    if (node instanceof Element) {
      if (node.matches('figcaption, svg, style, script, template, [hidden]')) return;
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility !== 'visible' || style.opacity === '0') return;
      if (node.matches(controls)) boxes.push(node.getBoundingClientRect());
      const assigned = node instanceof HTMLSlotElement ? node.assignedNodes({ flatten: true }) : [];
      for (const child of assigned.length ? assigned : (node.shadowRoot ?? node).childNodes) visit(child);
    } else if (node instanceof Text && node.data.trim()) {
      const range = document.createRange();
      range.selectNodeContents(node);
      boxes.push(...range.getClientRects());
    }
  };
  visit(figure);
  return boxes.filter(box => box.width > 0 && box.height > 0).map(local);
}

function rowsOf(targets: readonly DOMRect[]): number[][] {
  const rows: number[][] = [];
  for (const { y, at } of targets.map((box, at) => ({ y: middle(box), at })).sort((a, b) => a.y - b.y)) {
    const row = rows.at(-1);
    if (!row || y - middle(targets[row[0]!]!) >= ROW_SLOP) rows.push([at]);
    else row.push(at);
  }
  return rows.map(row => row.sort((a, b) => a - b));
}

function spread(marks: Mark[], left: number, right: number, direction: Figure['direction']): Mark[] {
  const physical = direction === 1 ? marks : [...marks].reverse();
  let previous = left + RADIUS - PITCH;
  for (const [at, mark] of physical.entries()) {
    const limit = right - RADIUS - (physical.length - at - 1) * PITCH;
    mark.x = previous = Math.max(previous + PITCH, Math.min(mark.x, limit));
  }
  return marks;
}

function layout(figures: Figure[], ink: DOMRect[], width: number, visibleWidth: number, height: number, allowSpace: boolean): Layout[] {
  const legacy = figures.map(original);
  const occupied: Mark[] = [];
  const captions = figures.map(figure => figure.caption);
  const fits = (marks: Mark[], direction: Figure['direction'], avoid: DOMRect[]) =>
    readingOrder(marks, direction) && marks.every((mark, at) => {
      const box = markBox(mark);
      return box.left >= -0.5 && box.right <= width + 0.5 && box.top >= -0.5 && box.bottom <= height + 0.5
        && !avoid.some(other => intersects(box, other))
        && ![...occupied, ...marks.slice(0, at)].some(other => intersects(box, markBox(other)));
    });

  // A clear original position takes priority over a new position in another figure.
  const planned = legacy.map((marks, at): Layout | undefined => {
    if (!fits(marks, figures[at]!.direction, [...ink, ...captions])) return undefined;
    occupied.push(...marks);
    return { marks };
  });

  return figures.map(({ box, caption, direction, targets }, at) => {
    if (planned[at]) return planned[at]!;
    const rows = rowsOf(targets);
    const options: Layout = { marks: [] };
    for (const row of rows) {
      const existing = row.map(index => legacy[at]![index]!);
      if (fits(existing, direction, [...ink, ...captions]) && readingOrder([...options.marks, ...existing], direction)
        && existing.every(mark => !options.marks.some(other => intersects(markBox(mark), markBox(other))))) {
        options.marks.push(...existing);
        continue;
      }
      const top = Math.min(...row.map(index => targets[index]!.top));
      const bottom = Math.max(...row.map(index => targets[index]!.bottom));
      // A low action row can sit directly below the surface. The caption gets its own gap.
      if (bottom >= box.bottom - 28 && top >= box.top + 44) {
        const below = spread(row.map(index => ({ number: index + 1, x: targets[index]!.left + targets[index]!.width / 2, y: box.bottom + RADIUS + GAP, edge: 'below' })), Math.max(0, box.left), Math.min(width, box.right), direction);
        const avoid = [...ink, ...captions.filter(other => !allowSpace || other !== caption), ...options.marks.map(markBox)];
        if (fits(below, direction, avoid) && readingOrder([...options.marks, ...below], direction)) {
          options.marks.push(...below);
          options.below = true;
          continue;
        }
      }
      const edge = direction === 1 ? box.left : box.right;
      const y = row.reduce((sum, index) => sum + middle(targets[index]!), 0) / row.length;
      const side = row.map((index, i): Mark => ({ number: index + 1, x: edge - direction * (RADIUS + GAP + (PITCH - 2) * (row.length - i - 1)), y, edge: 'side' }));
      if (fits(side, direction, [...ink, ...captions, ...options.marks.map(markBox)]) && readingOrder([...options.marks, ...side], direction)) {
        options.marks.push(...side);
        continue;
      }
      // Keep single-column stops beside wide figures when a one-marker gutter can restore them.
      if (allowSpace && rows.length > 1 && rows.every(item => item.length === 1) && side.some(mark => mark.x - RADIUS < 0 || mark.x + RADIUS > width)) {
        return { marks: [], gutter: true };
      }
      const strip = (targets.length - 1) * PITCH;
      const right = visibleWidth - Math.max(0, box.left) >= strip + 2 * RADIUS ? visibleWidth : width;
      const preferred = targets.length === 1 ? targets[0]!.left + targets[0]!.width / 2 : box.left + box.width / 2;
      const centre = Math.max(RADIUS + strip / 2, Math.min(right - RADIUS - strip / 2, preferred));
      const yAbove = box.top - RADIUS - GAP;
      const above = targets.map((_, index): Mark => ({ number: index + 1, x: centre + direction * (index * PITCH - strip / 2), y: yAbove, edge: 'above' }));
      occupied.push(...above);
      return { marks: above };
    }
    options.marks.sort((a, b) => a.number - b.number);
    occupied.push(...options.marks);
    return options;
  });
}

/** A short perpendicular connection to the target, if the full segment is clear. */
function leader(mark: Mark, target: DOMRect, obstacles: DOMRect[]): string {
  if (!mark.edge) return '';
  const { x, y } = mark;
  const upright = x > target.left + 1 && x < target.right - 1;
  const sideways = y > target.top + 1 && y < target.bottom - 1;
  const dy = upright ? (y < target.top ? target.top - y : target.bottom - y) : 0;
  const dx = !upright && sideways ? (x < target.left ? target.left - x : target.right - x) : 0;
  const length = Math.abs(dx || dy);
  if (length <= RADIUS + 2 || length > RADIUS + 24) return '';
  const x1 = x + Math.sign(dx) * RADIUS;
  const y1 = y + Math.sign(dy) * RADIUS;
  const x2 = x + dx - Math.sign(dx);
  const y2 = y + dy - Math.sign(dy);
  const stroke = new DOMRect(Math.min(x1, x2) - (dx ? 0 : 0.5), Math.min(y1, y2) - (dy ? 0 : 0.5), Math.abs(x2 - x1) || 1, Math.abs(y2 - y1) || 1);
  return obstacles.some(box => intersects(stroke, box)) ? '' : `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
}

export function focusMarks(visual: HTMLElement, stopsOf: (figure: HTMLElement) => HTMLElement[], controls: string): () => void {
  const figures = [...visual.querySelectorAll<HTMLElement>('.marks__value')];
  const layer = document.createElement('div');
  layer.className = 'marks__layer';
  layer.setAttribute('aria-hidden', 'true');
  visual.append(layer);

  const measure = () => {
    const stage = visual.getBoundingClientRect();
    // The stage is border-box. Its resolved width is in CSS pixels even when WebKit zooms the rectangle.
    const zoom = stage.width / parseFloat(getComputedStyle(visual).width) || 1;
    const local = (box: DOMRect) => new DOMRect((box.left - stage.left) / zoom + visual.scrollLeft, (box.top - stage.top) / zoom, box.width / zoom, box.height / zoom);
    const ink: DOMRect[] = [];
    const measured = figures.map((figure): Figure => {
      const targets = stopsOf(figure).map(control => local(control.getBoundingClientRect()));
      const visuals = [...figure.children].filter(child => child.localName !== 'figcaption').map(node => local(node.getBoundingClientRect()));
      const visible = [...visuals, ...targets].filter(box => box.width > 0 && box.height > 0);
      const l = Math.min(...visible.map(box => box.left));
      const t = Math.min(...visible.map(box => box.top));
      const r = Math.max(...visible.map(box => box.right));
      const b = Math.max(...visible.map(box => box.bottom));
      const caption = local(figure.querySelector('figcaption')!.getBoundingClientRect());
      ink.push(...protectedRects(figure, controls, local), ...targets);
      return { box: visible.length ? new DOMRect(l, t, r - l, b - t) : local(figure.getBoundingClientRect()), caption, targets, direction: getComputedStyle(figure).direction === 'rtl' ? -1 : 1 };
    });
    return { measured, ink, width: visual.scrollWidth, visibleWidth: stage.width / zoom, height: stage.height / zoom };
  };

  const place = () => {
    // Decide from the unmodified layout, then measure once more if a figure needs extra room.
    for (const figure of figures) {
      figure.removeAttribute('data-marks-focus-side');
      figure.style.removeProperty('--focus-side-width');
      figure.style.removeProperty('--focus-below');
    }
    layer.replaceChildren();
    let { measured, ink, width, visibleWidth, height } = measure();
    const first = layout(measured, ink, width, visibleWidth, height, true);
    for (const [at, { below, gutter }] of first.entries()) {
      const figure = figures[at]!;
      if (below) figure.style.setProperty('--focus-below', '18px');
      if (gutter) {
        figure.setAttribute('data-marks-focus-side', '');
        figure.style.setProperty('--focus-side-width', `${Math.ceil(measured[at]!.box.width) + 36}px`);
      }
    }
    const usesExtraSpace = first.some(item => item.below || item.gutter);
    if (usesExtraSpace) ({ measured, ink, width, visibleWidth, height } = measure());
    const planned = usesExtraSpace ? layout(measured, ink, width, visibleWidth, height, false) : first;
    const marks = planned.flatMap(({ marks }, at) => marks.map(mark => ({ mark, at, target: measured[at]!.targets[mark.number - 1]! })));
    const boxes = [...ink, ...measured.map(figure => figure.caption), ...marks.map(({ mark }) => markBox(mark))];
    const lines = marks.map(({ mark, target }) => leader(mark, target, boxes)).join('');
    layer.innerHTML = (lines ? `<svg class="marks__leaders" style="width:${width}px;height:${height}px">${lines}</svg>` : '')
      + marks.map(({ mark, at }) => `<span class="property-number marks__number" data-marks-value="${at}" style="left:${mark.x}px;top:${mark.y + RADIUS}px">${mark.number}</span>`).join('');
  };

  let visible = false;
  let frame = 0;
  const schedule = () => {
    if (!visible || frame) return;
    frame = requestAnimationFrame(() => { frame = 0; place(); });
  };
  const view = new IntersectionObserver(([entry]) => { visible = entry!.isIntersecting; schedule(); });
  view.observe(visual);
  const resize = new ResizeObserver(schedule);
  resize.observe(visual);
  for (const figure of figures) resize.observe(figure);
  document.fonts.addEventListener('loadingdone', schedule);
  window.addEventListener('resize', schedule);
  return () => {
    view.disconnect();
    resize.disconnect();
    document.fonts.removeEventListener('loadingdone', schedule);
    window.removeEventListener('resize', schedule);
    cancelAnimationFrame(frame);
    layer.remove();
  };
}
