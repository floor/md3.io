import type { BaseComponent, ElementComponent } from 'material/core/compose';
import createIconButton from 'material/components/icon-button';
import createMenu from 'material/components/menu';
import { PLAYGROUND_CLASSES as C, SURFACE_EVENTS, type SurfaceEdit, type SurfaceState } from './constants';
import type { PlaygroundConfig, ResolvedPlaygroundConfig } from './config';
import type { BlockMode } from './types';
import type { PlaygroundStep } from './render';
import { applyEdit, applySetEdit, componentMarkup, frameworkMarkup } from './edit';

type IconButton = ReturnType<typeof createIconButton>;
/** What the features share: the element, what to undo on destroy, and the block's icon buttons by kind. */
export interface Parts extends ElementComponent {
  cleanups: (() => void)[];
  tools: Partial<Record<'open' | 'code' | 'mode' | 'turn', IconButton>>;
  emit?: (event: string, data?: unknown) => void;
}

/** Takes over the server-rendered block (render.ts): the component's element is the existing one. */
export const withAdoptedElement = (config: PlaygroundConfig) => <T extends BaseComponent>(component: T): T & Parts => ({
  ...component,
  element: config.element,
  cleanups: [],
  tools: {},
  addClass(...classes: string[]) { config.element.classList.add(...classes); return this; },
  destroy() { /* the page owns the markup */ },
});

/**
 * The block's icon buttons, made material's standard icon buttons from the server's placeholders
 * (<button class="playground__tool …" data-icon>): the open button at the top left, the code at the top right,
 * the mode at the bottom left. The open button starts off when the server says so (its value shows open).
 */
export const withTools = (config: ResolvedPlaygroundConfig) => <T extends Parts>(component: T): T => {
  for (const placeholder of component.element.querySelectorAll<HTMLButtonElement>(`:scope > .${C.CORNER} > button.${C.TOOL}`)) {
    const kind = placeholder.classList.contains(C.OPEN) ? 'open' : placeholder.classList.contains(C.CODE) ? 'code' : placeholder.classList.contains(C.TURN) ? 'turn' : 'mode';
    const button = createIconButton({
      icon: config.icons[placeholder.dataset.icon ?? ''] ?? '', ariaLabel: placeholder.getAttribute('aria-label') ?? '',
      // The open button is the block's main action: tonal (the owner, 2026-11-28); the others standard.
      variant: kind === 'open' ? 'tonal' : 'standard', size: config.buttonSize, toggle: kind === 'code' || kind === 'turn', class: placeholder.className, disabled: placeholder.disabled,
    });
    for (const name of ['aria-controls', 'aria-expanded', 'aria-pressed', 'data-playground-steps']) {
      const value = placeholder.getAttribute(name);
      if (value !== null) button.element.setAttribute(name, value);
    }
    placeholder.replaceWith(button.element);
    component.tools[kind] = button;
    component.cleanups.push(() => button.destroy());
  }
  return component;
};

/** Material's icon button reads its state from the attribute and from its class: both, or the look stays. */
const setDisabled = (button: IconButton | undefined, disabled: boolean) => {
  if (!button) return;
  button.element.disabled = disabled;
  button.element.classList.toggle('mtrl-icon-button--disabled', disabled);
};

/**
 * The component shown, when it opens and closes (SURFACE_EVENTS): the open button is off while it is open, the
 * block keeps its height once it closed (its overlay gone), and the open button asks it to open again; focus
 * comes back to that button when the component closes with focus inside.
 */
export const withOpenable = (config: ResolvedPlaygroundConfig) => <T extends Parts>(component: T): T & { openValue(): void } => {
  const block = component.element;
  // A figure's images are part of a screen, not files to drag out (the owner, 2026-11-28); CSS stops the drag in
  // Chromium and WebKit (playground.css), this in Firefox.
  const noDrag = (event: DragEvent) => { if (event.target instanceof HTMLImageElement) event.preventDefault(); };
  block.addEventListener('dragstart', noDrag);
  component.cleanups.push(() => block.removeEventListener('dragstart', noDrag));
  const button = component.tools.open;
  const steps = JSON.parse(button?.element.dataset.playgroundSteps ?? 'null') as PlaygroundStep[] | null;
  const surface = () => block.querySelector<HTMLElement>(`[${C.SURFACE}="events"]`);
  // A material element shown as itself (<m-side-sheet data-playground-surface="attribute" open>): its open
  // attribute is its state, and setting it opens it again; no code of its own.
  const element = block.querySelector<HTMLElement>(`[${C.SURFACE}="attribute"]`);
  const state = (open: boolean, focused: boolean) => {
    if (steps) return;
    if (!open) {
      block.style.minHeight = `${block.getBoundingClientRect().height}px`;
      setDisabled(component.tools.open, false);
      if (focused) component.tools.open?.element.focus({ preventScroll: true });
    } else setDisabled(component.tools.open, true);
  };
  const onState = (event: Event) => {
    const { open } = (event as CustomEvent<SurfaceState>).detail;
    const inside = surface()?.shadowRoot?.activeElement ?? (surface()?.contains(document.activeElement) ? document.activeElement : null);
    state(open, !!inside);
  };
  block.addEventListener(SURFACE_EVENTS.STATE, onState);
  let observer: MutationObserver | undefined;
  if (element) {
    let open = element.hasAttribute('open');
    observer = new MutationObserver(() => {
      if (element.hasAttribute('open') === open) return;
      open = !open;
      state(open, element.contains(document.activeElement) || document.activeElement === document.body);
    });
    observer.observe(element, { attributes: true, attributeFilter: ['open'] });
  }
  // A modal figure's scrim, drawn beside the element (data-playground-scrim): a press on it closes the element, as
  // a modal sheet's scrim does.
  const scrim = element ? block.querySelector<HTMLElement>(`[${C.SCRIM}]`) : null;
  const onScrim = () => element?.removeAttribute('open');
  scrim?.addEventListener('click', onScrim);
  component.cleanups.push(() => scrim?.removeEventListener('click', onScrim));
  // With steps, the button loops through the element's states (the owner, 2026-11-28): it shows the step after
  // the state the element is in, however it got there (the button, a drag, its close button, the scrim, Escape).
  const stateOf = (target: HTMLElement) => !target.hasAttribute('open') ? 'closed'
    : steps?.find(step => step.to !== 'open' && step.to !== 'closed' && target.hasAttribute(step.to))?.to ?? 'open';
  const nextStep = () => {
    if (!element || !steps) return undefined;
    const index = steps.findIndex(step => step.to === stateOf(element));
    return steps[(index + 1) % steps.length];
  };
  const showStep = () => {
    const step = nextStep();
    if (!step || !button) return;
    button.icon.setIcon(config.icons[step.icon] ?? '');
    button.element.setAttribute('aria-label', step.label);
  };
  let stepObserver: MutationObserver | undefined;
  if (element && steps) {
    stepObserver = new MutationObserver(showStep);
    stepObserver.observe(element, { attributes: true, attributeFilter: ['open', ...steps.map(step => step.to).filter(to => to !== 'open' && to !== 'closed')] });
    showStep();
  }
  const onOpen = () => {
    const step = nextStep();
    if (element && step) {
      for (const other of steps!) if (other.to !== 'open' && other.to !== 'closed') element.toggleAttribute(other.to, other.to === step.to);
      element.toggleAttribute('open', step.to !== 'closed');
    } else if (element) element.setAttribute('open', '');
    else surface()?.dispatchEvent(new CustomEvent(SURFACE_EVENTS.OPEN));
  };
  component.tools.open?.element.addEventListener('click', onOpen);
  component.cleanups.push(() => stepObserver?.disconnect());
  component.cleanups.push(() => { observer?.disconnect(); block.removeEventListener(SURFACE_EVENTS.STATE, onState); component.tools.open?.element.removeEventListener('click', onOpen); });
  return { ...component, openValue: onOpen };
};

/** A figure waits this long for its components at most: a script that never comes does not hide it for good. */
const DRAWN_WITHIN = 6000;
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

/**
 * Once every component in a figure is drawn: server-rendered (its shadow root in the markup), its stylesheets
 * loaded; or defined, for one that is not. Then two frames, for a surface that places itself as it mounts.
 */
async function whenDrawn(figure: Element): Promise<void> {
  const until = performance.now() + DRAWN_WITHIN;
  const components = () => [figure, ...figure.querySelectorAll('*')].filter(node => node.localName.includes('-') && !node.localName.endsWith('-item'));
  const drawn = (node: Element) => {
    if (customElements.get(node.localName)) return !!node.shadowRoot;
    return !!node.shadowRoot && [...node.shadowRoot.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].every(link => link.sheet);
  };
  while (performance.now() < until && !components().every(drawn)) await nextFrame();
  await nextFrame();
  await nextFrame();
}

/**
 * The content keeps its width: a figure wider than its block (a phone's screen in a row of two) is zoomed down
 * to fit, never the page made wider (the owner, 2026-11-28). Room is kept on each side for the icon buttons.
 */
export const withFit = <T extends Parts>(component: T): T => {
  const block = component.element;
  // A scene lays its items out itself (withRenderer).
  if (block.dataset.playgroundRenderer) { block.dataset.playgroundFitted = ''; return component; }
  const value = block.querySelector<HTMLElement>(`:scope > .${C.VALUE}`);
  // The figure's content, not its number: the number stays its size beside it.
  const content = value ? value.querySelector<HTMLElement>(':scope > :not(figcaption)') : block.querySelector<HTMLElement>(`:scope > :not(.${C.CORNER}):not(.${C.CODE_VIEW})`);
  if (!content) { block.dataset.playgroundFitted = ''; return component; }
  // The buttons sit in the corners, above and below a figure that is centred: a little room on each side.
  const SIDE_ROOM = 8;
  let frame = 0;
  const fit = () => {
    frame = 0;
    content.style.zoom = '';
    const style = getComputedStyle(block);
    const natural = content.getBoundingClientRect().width;
    // What the figure adds beside its content: the number's column and the gap (its grid's first track).
    const grid = value ? getComputedStyle(value) : null;
    const around = grid ? (parseFloat(grid.gridTemplateColumns.split(' ')[0] ?? '0') || 0) + (parseFloat(grid.columnGap) || 0) : 0;
    const room = block.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - around - SIDE_ROOM * 2;
    // A block given its height by its place (At a glance, as tall as its points) fits the figure's height too.
    const tall = content.getBoundingClientRect().height;
    const roomTall = block.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const scale = Math.min(natural > room && room > 0 ? room / natural : 1, tall > roomTall + 1 && roomTall > 0 ? roomTall / tall : 1);
    if (scale < 1) content.style.zoom = String(Math.max(0.5, scale));
  };
  // Fitted, then shown once every component in it is drawn (playground.css keeps it hidden until then): no glimpse
  // of it unzoomed or of a component's bare content on load (the owner, 2026-11-28 and 2026-11-29).
  fit();
  let live = true;
  void whenDrawn(content).then(() => {
    if (!live) return;
    fit();
    block.dataset.playgroundFitted = '';
  });
  component.cleanups.push(() => { live = false; });
  const observer = new ResizeObserver(() => { if (!frame) frame = requestAnimationFrame(fit); });
  observer.observe(block);
  // And its content: a figure that draws after the first fit (a catalog surface) has its size only then.
  observer.observe(content);
  component.cleanups.push(() => { observer.disconnect(); cancelAnimationFrame(frame); });
  return component;
};

/**
 * The block's own light or dark mode, on the page's theme: the theme sheets' selectors are attributes, so
 * material's colours follow on the block alone. The button names the mode it switches to.
 */
export const withMode = (config: ResolvedPlaygroundConfig) => <T extends Parts>(component: T): T & { setMode(mode: BlockMode | null): void; getMode(): BlockMode } => {
  const { appearance } = config;
  const pageMode = () => appearance.mode();
  const pageTheme = () => appearance.theme();
  const block = component.element;
  const button = component.tools.mode;
  const getMode = (): BlockMode => (block.dataset.themeMode as BlockMode | undefined) ?? pageMode();
  const show = () => {
    if (block.dataset.themeMode) block.dataset.theme = pageTheme();
    if (!button) return;
    const dark = getMode() === 'dark';
    button.icon.setIcon(dark ? config.icons.light : config.icons.dark);
    button.element.setAttribute('aria-label', `Show this block in ${dark ? 'light' : 'dark'} mode`);
  };
  const setMode = (mode: BlockMode | null) => {
    if (!mode || mode === pageMode()) { delete block.dataset.themeMode; delete block.dataset.theme; }
    else { block.dataset.themeMode = mode; block.dataset.theme = pageTheme(); }
    show();
    component.emit?.('mode', { mode: block.dataset.themeMode ? mode : null });
  };
  const onClick = () => setMode(getMode() === 'dark' ? 'light' : 'dark');
  button?.element.addEventListener('click', onClick);
  component.cleanups.push(appearance.subscribe(show), () => button?.element.removeEventListener('click', onClick));
  show();
  return { ...component, setMode, getMode };
};

/** A set's block while it shows its code, at least, in px. */
const SET_CODE_HEIGHT = 320;

/**
 * The code in the value's place, filling the block; it follows the site's mode, so the block's own mode waits
 * until the value is back. One pre per framework: the site's framework shows (vanilla when it has no other).
 * Its copy button copies the code shown.
 */
export const withCodeView = (config: ResolvedPlaygroundConfig) => <T extends Parts>(component: T): T & { showCode(shown: boolean): void; isCodeShown(): boolean } => {
  const { framework, appearance } = config;
  const block = component.element;
  const button = component.tools.code;
  const view = document.getElementById(button?.element.getAttribute('aria-controls') ?? '');
  if (!view) return { ...component, showCode() {}, isCodeShown: () => false };
  const pres = [...view.querySelectorAll<HTMLPreElement>(':scope > pre[data-framework]')];
  const shownPre = () => pres.find(pre => !pre.hidden) ?? pres[0];
  const showFramework = () => {
    const wanted = pres.some(pre => pre.dataset.framework === framework.get()) ? framework.get() : pres[0]?.dataset.framework;
    for (const pre of pres) pre.hidden = pre.dataset.framework !== wanted;
  };
  const copy = createCopy(config, () => shownPre()?.textContent ?? '');
  view.append(copy.element);
  // The code can be edited (the owner, 2026-11-28); back to the preview, the live framework's edit (the Web
  // Components code, config.liveFramework) is applied to the component (edit.ts). Each pre keeps what it served.
  const served = new Map(pres.map(pre => [pre, pre.textContent ?? '']));
  for (const pre of pres) {
    pre.contentEditable = 'plaintext-only';
    pre.spellcheck = false;
    pre.setAttribute('aria-label', `${pre.dataset.framework} code, editable`);
  }
  // Each framework's code as the element's markup (edit.ts): the Web Components code as it is, React, Solid,
  // Svelte and Vue translated; Vanilla's options do not map onto attributes, so it stays out of the preview.
  const isSet = !!block.querySelector('[data-playground-set]');
  const markupOf = (pre: HTMLPreElement, code: string) => pre.dataset.framework === config.liveFramework ? code
    : isSet ? config.markupFrameworks.includes(pre.dataset.framework ?? '') ? componentMarkup(code) : null
    : config.markupFrameworks.includes(pre.dataset.framework ?? '') ? frameworkMarkup(code) : null;
  const applied = new Map(pres.map(pre => [pre, markupOf(pre, served.get(pre)!)]));
  // A surface of its own (surface.ts) is offered the whole code and rebuilds itself from it.
  const offered = new Map(served);
  const offer = (pre: HTMLPreElement): boolean => {
    const code = pre.textContent ?? '';
    const surface = block.querySelector(`[${C.SURFACE}="events"]`);
    const html = pre.dataset.framework === config.liveFramework;
    if (!surface || code === offered.get(pre) || (!html && !config.markupFrameworks.includes(pre.dataset.framework ?? ''))) return false;
    offered.set(pre, code);
    return !surface.dispatchEvent(new CustomEvent<SurfaceEdit>(SURFACE_EVENTS.EDIT, { detail: { markup: html ? code : componentMarkup(code) }, cancelable: true }));
  };
  const isCodeShown = () => !view.hidden;
  const showCode = (shown: boolean) => {
    if (shown === isCodeShown()) return;
    const pre = shownPre();
    const before = pre ? applied.get(pre) : null;
    if (!shown && pre && !offer(pre) && before != null) {
      const edited = markupOf(pre, pre.textContent ?? '');
      const figure = [...block.children].find(child => child !== view && !child.classList.contains(C.CORNER));
      // Applied, the edit becomes this framework's baseline: a further edit applies only what changes then.
      if (edited && figure && (isSet ? applySetEdit : applyEdit)(figure, before, edited)) applied.set(pre, edited);
    }
    // The block keeps its height; a set's stage is low and its code long, so it grows to show some of it.
    const height = block.getBoundingClientRect().height;
    block.style.height = shown ? `${isSet && block.querySelector('figure') ? Math.max(height, SET_CODE_HEIGHT) : height}px` : '';
    view.hidden = !shown;
    block.classList.toggle(C.IS_CODE, shown);
    if (shown && block.dataset.themeMode) {
      block.dataset.ownMode = block.dataset.themeMode;
      delete block.dataset.themeMode; delete block.dataset.theme;
    } else if (!shown && block.dataset.ownMode) {
      block.dataset.themeMode = block.dataset.ownMode; block.dataset.theme = appearance.theme();
      delete block.dataset.ownMode;
    }
    button?.element.setAttribute('aria-expanded', String(shown));
    // The button names where it leads: the code, or back to the preview.
    button?.icon.setIcon(shown ? config.icons.preview : config.icons.code);
    button?.element.setAttribute('aria-label', shown ? 'Show the preview' : 'Show the code');
    component.emit?.('code', { shown });
  };
  const onClick = () => showCode(!isCodeShown());
  button?.element.addEventListener('click', onClick);
  showFramework();
  component.cleanups.push(framework.subscribe(showFramework), () => { copy.destroy(); button?.element.removeEventListener('click', onClick); });
  return { ...component, showCode, isCodeShown };
};

/**
 * The code view's copy button: material's standard icon button, which copies the code shown and acknowledges for
 * a moment with a check in the success colour (--playground-success), or a cross in the error colour.
 */
function createCopy(config: ResolvedPlaygroundConfig, text: () => string) {
  const button = createIconButton({ icon: config.icons.copy, ariaLabel: 'Copy code', variant: 'standard', size: config.buttonSize, class: `${C.COPY} ${C.REVEAL}` });
  const element = button.element;
  let reset: ReturnType<typeof setTimeout> | undefined;
  const settle = () => { button.icon.setIcon(config.icons.copy); delete element.dataset.state; element.setAttribute('aria-label', 'Copy code'); };
  const onClick = async () => {
    const ok = await config.copy(text());
    button.icon.setIcon(ok ? config.icons.copied : config.icons.failed);
    element.dataset.state = ok ? 'copied' : 'failed';
    element.setAttribute('aria-label', ok ? 'Copied' : 'Copy failed');
    clearTimeout(reset);
    reset = setTimeout(settle, config.acknowledge);
  };
  element.addEventListener('click', onClick);
  return { element, destroy() { clearTimeout(reset); element.removeEventListener('click', onClick); button.destroy(); } };
}

/**
 * The code view's framework button: its icon the site framework's logo, material's menu of the frameworks'
 * logos (names for assistive technology). The choice is the page's (config.framework), so every code view
 * follows.
 */
export const withFrameworkMenu = (config: ResolvedPlaygroundConfig) => <T extends Parts>(component: T): T => {
  const { framework } = config;
  const placeholder = component.element.querySelector<HTMLButtonElement>(`.${C.CODE_VIEW} > button.${C.FRAMEWORK}`);
  if (!placeholder) return component;
  const logos = new Map([...placeholder.parentElement!.querySelectorAll<HTMLElement>(`.${C.FRAMEWORKS} > [data-framework]`)]
    .map(logo => [logo.dataset.framework!, { label: logo.dataset.label!, svg: logo.innerHTML }]));
  const current = () => (logos.has(framework.get()) ? framework.get() : [...logos.keys()][0] ?? '');
  const button = createIconButton({ icon: logos.get(current())?.svg ?? '', ariaLabel: 'Framework', variant: 'standard', size: config.buttonSize, class: placeholder.className });
  button.element.setAttribute('aria-haspopup', 'menu');
  placeholder.replaceWith(button.element);
  const menu = createMenu({ opener: button.element, class: 'playground__framework-menu', items: [...logos].map(([id, { label, svg }]) => ({ id, text: label, icon: svg })), position: 'bottom-end' } as never);
  // The menu may open outside the block: it carries the block's button size (playground.css) itself.
  (menu as unknown as { element: HTMLElement }).element.style.setProperty('--playground-button-size', getComputedStyle(component.element).getPropertyValue('--playground-button-size') || '28px');
  const show = () => {
    const id = current();
    button.icon.setIcon(logos.get(id)?.svg ?? '');
    button.element.setAttribute('aria-label', `Framework: ${logos.get(id)?.label ?? id}`);
    menu.setSelected?.(id);
  };
  menu.on?.('select', (event: { itemId?: string; item?: { id?: string } }) => {
    const id = event?.itemId ?? event?.item?.id;
    if (!id) return;
    framework.set(id);
  });
  show();
  component.cleanups.push(framework.subscribe(show), () => { menu.destroy(); button.destroy(); });
  return component;
};

/**
 * A playground with a layers view (data-playground-renderer="layers"): its button shows each item from the side,
 * every layer a straight bar at its elevation (renderers/layers.ts), and back; at once, with no transition. The
 * view's code loads on the first press.
 */
export const withRenderer = <T extends Parts>(component: T): T => {
  const stage = component.element;
  if (stage.dataset.playgroundRenderer !== 'layers') return component;
  const button = component.tools.turn;
  if (!button) return component;
  let handle: Promise<import('./renderers/layers').LayersHandle> | undefined;
  const onClick = async () => {
    handle ??= import('./renderers/layers').then(({ mountLayers }) => mountLayers(stage));
    const scene = await handle;
    const side = !scene.isSide();
    button.element.setAttribute('aria-pressed', String(side));
    button.element.setAttribute('aria-label', side ? 'Show the front' : 'Show each part at its elevation');
    await scene.setSide(side);
  };
  // Turning is no press outside the scene's open components (a FAB menu stays open).
  const keep = (event: Event) => event.stopPropagation();
  button.element.addEventListener('pointerdown', keep);
  button.element.addEventListener('mousedown', keep);
  button.element.addEventListener('click', onClick);
  component.cleanups.push(() => {
    button.element.removeEventListener('pointerdown', keep);
    button.element.removeEventListener('mousedown', keep);
    button.element.removeEventListener('click', onClick);
    void handle?.then(scene => scene.destroy());
  });
  return component;
};
