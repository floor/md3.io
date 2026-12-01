const DIAMETER = 24;
const STEP = 32;
const SCENE_INSET = 36;
const CLEARANCE = 6;
let maskSequence = 0;

/** The text and controls a leader must leave clear, including slotted content. */
function protectedRects(scene: HTMLElement, controls: string): DOMRect[] {
  const boxes: DOMRect[] = [];
  const visit = (node: Node) => {
    if (node instanceof Element) {
      if (node.matches('svg, style, script, template, [hidden]')) return;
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
  visit(scene);
  return boxes.filter(box => box.width > 0 && box.height > 0);
}

/** Keep the label centred over its stop where possible, and spread crowded stops in visual order. */
function centres(targets: readonly { x: number; index: number }[], width: number, rtl: boolean): number[] {
  const ordered = [...targets].sort((a, b) => a.x - b.x || (rtl ? b.index - a.index : a.index - b.index));
  const points: number[] = [];
  let previous = DIAMETER / 2 - STEP;
  for (const [at, { x, index }] of ordered.entries()) {
    const right = width - DIAMETER / 2 - (ordered.length - at - 1) * STEP;
    previous = Math.max(previous + STEP, Math.min(x, right));
    points[index] = previous;
  }
  return points;
}

export function focusMarks(visual: HTMLElement, stopsOf: (figure: HTMLElement) => HTMLElement[], controls: string): () => void {
  const figures = [...visual.querySelectorAll<HTMLElement>('.marks__value')].map((figure, index) => {
    const scene = figure.querySelector<HTMLElement>('.marks__scene')!;
    const layer = document.createElement('div');
    layer.className = 'marks__layer';
    layer.setAttribute('aria-hidden', 'true');
    figure.append(layer);
    return { figure, scene, layer, index, mask: `marks-ink-${++maskSequence}` };
  });

  const place = () => {
    for (const { figure, scene, layer, index, mask } of figures) {
      const stops = stopsOf(figure);
      const count = String(stops.length);
      if (figure.style.getPropertyValue('--focus-stops') !== count) figure.style.setProperty('--focus-stops', count);
      if (!stops.length) { layer.replaceChildren(); continue; }
      const measure = () => {
        const protectedBoxes = protectedRects(scene, controls);
        const bounds = stops.map(stop => stop.getBoundingClientRect());
        const sceneBox = scene.getBoundingClientRect();
        const firstInk = Math.min(sceneBox.top, ...protectedBoxes.map(box => box.top), ...bounds.map(box => box.top));
        return { protectedBoxes, bounds, frame: figure.getBoundingClientRect(), sceneBox, firstInk };
      };
      let geometry = measure();
      if (!geometry.frame.width || !geometry.frame.height) continue;
      // Stacked full-width controls leave no clear vertical path through the scene.
      // Reserve a gutter at the inline end, within the scrollable figure, for their leaders.
      const measureSideRoutes = () => {
        const { bounds, sceneBox } = geometry;
        const fullWidth = (box: DOMRect) => box.width >= sceneBox.width - 4;
        return bounds.map(box => fullWidth(box) && bounds.some(earlier => earlier.bottom <= box.top + 1 && fullWidth(earlier)));
      };
      const sideRoutes = measureSideRoutes();
      const gutter = 4 * (sideRoutes.filter(Boolean).length + 1);
      const inset = sideRoutes.includes(true) ? `${gutter}px` : '';
      if (figure.style.getPropertyValue('--focus-leader-gutter') !== inset) {
        figure.toggleAttribute('data-marks-side-leaders', Boolean(inset));
        figure.style.setProperty('--focus-leader-gutter', inset);
        geometry = measure();
      }
      const spill = Math.ceil((geometry.sceneBox.top - geometry.firstInk) * figure.clientHeight / geometry.frame.height);
      const overhang = Math.max(0, spill - (SCENE_INSET - DIAMETER - CLEARANCE));
      if (parseFloat(figure.style.getPropertyValue('--focus-overhang') || '0') !== overhang) {
        figure.style.setProperty('--focus-overhang', `${overhang}px`);
        geometry = measure();
      }

      const { protectedBoxes, bounds, frame, firstInk } = geometry;
      const { clientWidth: width, clientHeight: height } = figure;
      // DOM rectangles include zoom; the layer and its CSS positions use the figure's own units.
      const unitX = width / frame.width;
      const unitY = height / frame.height;
      const localX = (x: number) => (x - frame.left) * unitX;
      const localY = (y: number) => (y - frame.top) * unitY;

      const targets = bounds.map((box, index) => ({ x: localX(box.left + box.width / 2), y: localY(box.top), index }));
      const rtl = getComputedStyle(figure).direction === 'rtl';
      const points = centres(targets, width, rtl);
      let track = 0;
      const leaders = targets.flatMap(({ x, y }, at) => {
        const centre = points[at]!;
        if (Math.abs(centre - x) <= 0.5 && y <= localY(firstInk) + 1) return [];
        if (sideRoutes[at]) {
          const box = bounds[at]!;
          const end = localX(rtl ? box.left : box.right);
          const sign = rtl ? -1 : 1;
          track += 1;
          const column = end + sign * (4 * track);
          const lane = DIAMETER + 3 + 2 * track;
          return [`M${centre},${DIAMETER} V${lane} H${column} V${localY(box.top + box.height / 2)} H${end}`];
        }
        const bend = Math.max(DIAMETER, y - 4);
        return [`M${centre},${DIAMETER} V${bend} H${x} V${y}`];
      });
      const keepClear = protectedBoxes.map(box =>
        `<rect x="${localX(box.left) - 1}" y="${localY(box.top) - 1}" width="${box.width * unitX + 2}" height="${box.height * unitY + 2}" fill="black"/>`).join('');
      // Leaders may cross the component's surface. Mask its text and controls so their ink stays clear.
      const lines = leaders.length
        ? `<svg class="marks__leaders" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none"><mask id="${mask}" maskUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="white"/>${keepClear}</mask><path mask="url(#${mask})" d="${leaders.join(' ')}"/></svg>`
        : '';
      layer.innerHTML = lines + points.map((left, at) =>
        `<span class="property-number marks__number" data-marks-value="${index}" style="left:${left}px">${at + 1}</span>`).join('');
    }
  };

  let visible = false;
  let frame = 0;
  const schedule = () => {
    if (!visible || frame) return;
    frame = requestAnimationFrame(() => { frame = 0; place(); });
  };
  const view = new IntersectionObserver(([entry]) => {
    visible = entry!.isIntersecting;
    schedule();
  });
  view.observe(visual);
  const resize = new ResizeObserver(schedule);
  for (const { figure, scene } of figures) { resize.observe(figure); resize.observe(scene); }
  document.fonts.addEventListener('loadingdone', schedule);
  window.addEventListener('resize', schedule);
  return () => {
    view.disconnect();
    resize.disconnect();
    document.fonts.removeEventListener('loadingdone', schedule);
    window.removeEventListener('resize', schedule);
    cancelAnimationFrame(frame);
    for (const { layer } of figures) layer.remove();
  };
}
