// An Accessibility page's figures (src/server/accessibility-figures.ts): numbers on what Tab stops at, in its order,
// or an outline around what can be pressed, both measured on the component as it stands.
const inside = (root: ParentNode): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('*')].flatMap(node => [node, ...(node.shadowRoot ? inside(node.shadowRoot) : [])]);
/** Out of Tab's way: inside a host whose tabindex is -1 (a roving toolbar's other buttons). */
const skipped = (node: Element): boolean => {
  const root = node.getRootNode();
  return root instanceof ShadowRoot && (root.host.getAttribute('tabindex') === '-1' || skipped(root.host));
};
const NATIVE_CONTROL = 'button, input, select, textarea, a[href]';
const POINTER_ROLE = ['button', 'checkbox', 'combobox', 'link', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'radio', 'slider', 'spinbutton', 'switch', 'tab', 'textbox'].map(role => `[role="${role}"]`).join(', ');
// A host that delegates its focus is no stop or separate target: the control inside it is.
const controls = (figure: HTMLElement, focus: boolean) => {
  const found = inside(figure).filter(node => {
    if (node.matches(':disabled') || node.shadowRoot?.delegatesFocus) return false;
    if (!focus && node.getAttribute('aria-disabled') === 'true') return false;
    if (figure.dataset.marksMeasure) return node.matches(figure.dataset.marksMeasure);
    return focus ? node.matches(`${NATIVE_CONTROL}, [tabindex]`) && node.tabIndex >= 0 && !skipped(node)
      : node.matches(`${NATIVE_CONTROL}, ${POINTER_ROLE}`);
  })
    // A native input that takes no room is its label (a radio).
    .map(node => !node.getBoundingClientRect().width && (node as HTMLInputElement).labels?.[0] || node)
    // An input that takes no press is pressed through what is around it (a select's field).
    .map(node => { let pressed: HTMLElement | null = node; while (pressed && getComputedStyle(pressed).pointerEvents === 'none') pressed = pressed.parentElement; return pressed ?? node; })
    .filter(node => node.getBoundingClientRect().width > 0 && getComputedStyle(node).visibility === 'visible');
  return focus ? found : [...new Set(found)];
};

/** How far from its centre a control answers the pointer, in each direction. */
function pressable(control: HTMLElement): DOMRect {
  const box = control.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const answers = (px: number, py: number) => {
    let hit = document.elementFromPoint(px, py);
    while (hit?.shadowRoot) {
      const deeper = hit.shadowRoot.elementFromPoint(px, py);
      if (!deeper || deeper === hit) break;
      hit = deeper;
    }
    // In the flattened tree: text slotted in a control answers as the control's host, an element as itself.
    for (let node: Element | null = hit; node; node = node.assignedSlot ?? node.parentElement) if (node === control) return true;
    const root = control.getRootNode();
    return root instanceof ShadowRoot && hit === root.host && root.elementsFromPoint(px, py).includes(control);
  };
  const reach = (dx: number, dy: number) => {
    let far = 0;
    while (far < 200 && answers(x + dx * (far + 0.5), y + dy * (far + 0.5))) far += 0.5;
    return far;
  };
  const [left, right, up, down] = [reach(-1, 0), reach(1, 0), reach(0, -1), reach(0, 1)];
  return new DOMRect(x - left, y - up, left + right, up + down);
}

/** Where each size is written: above its target, or, where that place is another target's (a list's items), beside it,
 * a stack's all in one column. Without room beside, a wide target carries its own, at its end; else it stays above. */
function sizePlaces(boxes: DOMRect[], frame: DOMRect): { side: 'above' | 'right' | 'left' | 'inside'; left: number; top: number }[] {
  const [width, height, gap] = [44, 16, 16];
  const free = (left: number, top: number, own: number) => left >= frame.left && left + width <= frame.right
    && !boxes.some((box, index) => index !== own && left < box.right && box.left < left + width && top < box.bottom && box.top < top + height);
  const above = boxes.map((box, index) => free(box.left + box.width / 2 - width / 2, box.top - 4 - height, index));
  // A stack: same start, one under the other, at most a row left out between two (a disabled one).
  const stack = (from: number): number[] => {
    const found = [from];
    for (const at of found) boxes.forEach((box, index) => {
      const [upper, lower] = box.top < boxes[at]!.top ? [box, boxes[at]!] : [boxes[at]!, box];
      if (!found.includes(index) && Math.abs(box.left - boxes[at]!.left) < 1 && lower.top - upper.bottom <= upper.height + 2) found.push(index);
    });
    return found;
  };
  return boxes.map((box, index) => {
    const centre = { side: 'above' as const, left: box.left + box.width / 2, top: box.top - 4 };
    const members = stack(index);
    if (members.every(member => above[member])) return centre;
    const top = box.top + box.height / 2;
    const beside = (left: number) => members.every(member => free(left, boxes[member]!.top + boxes[member]!.height / 2 - height / 2, member));
    const right = Math.max(...members.map(member => boxes[member]!.right)) + gap;
    if (beside(right)) return { side: 'right', left: right, top };
    if (beside(box.left - gap - width)) return { side: 'left', left: box.left - gap, top };
    if (box.width >= 160) return { side: 'inside', left: box.right - gap, top };
    return centre;
  });
}

export function marks(visual: HTMLElement): () => void {
  const layer = document.createElement('div');
  layer.className = 'marks__layer';
  layer.setAttribute('aria-hidden', 'true');
  visual.append(layer);
  const place = () => {
    const base = visual.getBoundingClientRect();
    const drawn: string[] = [];
    const focus = visual.dataset.marks === 'focus';
    for (const [at, figure] of [...visual.querySelectorAll<HTMLElement>('.marks__value')].entries()) {
      const surface = figure.querySelector<HTMLElement>(':scope > .marks__surface');
      // The diagram is inert between measurements, so Tab can never enter its open overlay.
      if (surface) surface.inert = false;
      try {
        const all = controls(figure, focus);
        const start = figure.dataset.marksStart;
        const first = start ? all.findIndex(control => control.matches(start)) : -1;
        figure.toggleAttribute('data-marks-start-found', first >= 0);
        if (first > 0) all.push(...all.splice(0, first));
        const tops = all.map(control => control.getBoundingClientRect().top);
        const stacked = all.length > 1 && Math.max(...tops) - Math.min(...tops) > 24;
        all.forEach((control, index) => {
          if (focus) {
            const box = control.getBoundingClientRect();
            // Stacked, beside each, where its line starts; in a row, above each.
            const [left, top] = stacked ? [getComputedStyle(figure).direction === 'rtl' ? box.right - base.left + 24 : box.left - base.left - 24, box.top - base.top + box.height / 2 + 12] : [box.left - base.left + box.width / 2, box.top - base.top - 12];
            drawn.push(`<span class="property-number marks__number" data-marks-value="${at}" style="left:${left}px;top:${top}px">${index + 1}</span>`);
          }
        });
        if (!focus) {
          const boxes = all.map(pressable);
          const sides = sizePlaces(boxes, base);
          boxes.forEach((box, index) => {
            const { side, left, top } = sides[index]!;
            drawn.push(`<span class="marks__target" style="left:${box.left - base.left}px;top:${box.top - base.top}px;width:${box.width}px;height:${box.height}px"></span>`
              + `<span class="marks__size marks__size--${side}" data-marks-value="${at}" style="left:${left - base.left}px;top:${top - base.top}px">${Math.round(box.width)} × ${Math.round(box.height)}</span>`);
          });
        }
      } finally { if (surface) surface.inert = true; }
    }
    layer.innerHTML = drawn.join('');
  };
  // What can be pressed is only known of what is in the window.
  let seen = false;
  const onView = new IntersectionObserver(entries => { seen = entries.some(entry => entry.isIntersecting); if (seen) requestAnimationFrame(place); }, { threshold: [0, 0.5, 1] });
  onView.observe(visual);
  const resize = new ResizeObserver(() => { if (seen) place(); });
  resize.observe(visual);
  return () => { onView.disconnect(); resize.disconnect(); layer.remove(); };
}
