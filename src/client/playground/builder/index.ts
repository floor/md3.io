// A Playground's builder (features.ts, withBuilder): its figure is a layout the reader makes. A component, or a module for a
// pane, is dragged from over the figure to a place of the scaffold, or pressed and then its place pressed, in the figure or
// in the panel's list, which a keyboard reaches. A component pressed in the figure, or in the panel, shows its options
// there. The layout is data (src/shared/builder.ts): each change asks the server for its markup, and only what changed in
// the figure is replaced (patch.ts), so the app keeps its state; its code follows in the code view.
import 'material/elements/css/button';
import 'material/elements/css/button-group';
import 'material/elements/css/icon-button';
import 'material/elements/css/list';
import 'material/elements/css/select';
import 'material/elements/css/switch';
import 'material/elements/css/text-field';
import { defineButton, defineButtonGroup, defineIconButton, defineList, defineSelect, defineSwitch, defineTextField } from 'material/elements';
import {
  PARTS, SCAFFOLDS, ids, isFrame, nameOf, readLayout, spotOf, spotsOf, startOf, targetsOf, withNode, withOptions, without,
  type BuiltNode, type Frame, type Options, type PartId, type Placed, type ScaffoldId, type Target,
} from '../../../shared/builder';
import type { ComponentState } from '../../../shared/content/types';
import { openPane } from '../../../../data/scenes/open-pane.js';
import { defineParts } from '../../catalog/scaffold';
import { dropPlaces } from './places';
import { patch } from './patch';
import { optionRows } from './options';

interface Given { layout: Frame; states: Record<string, ComponentState>; api: { layout: string; code: string }; icons: Record<string, string> }
type Shown = HTMLElement & { show?: (pane: string) => void };

/** An element with its attributes: the panel's are material's. */
const make = (tag: string, attributes: Record<string, string | true> = {}, text = '') => {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value === true ? '' : value);
  if (text) element.textContent = text;
  return element;
};

export function mountBuilder(block: HTMLElement, { renewCode }: { renewCode: (url: string) => void }): () => void {
  const find = <T extends Element = HTMLElement>(selector: string) => block.querySelector<T>(selector)!;
  const palette = find('.playground__builder--palette'), panel = find('.playground__builder--panel');
  const title = find('[data-builder-title]'), body = find('[data-builder-body]'), status = find('[data-builder-status]');
  const screen = find('.device-stage__screen'), viewport = find('.device-stage__viewport');
  const given = JSON.parse(find('[data-builder-state]').textContent!) as Given;
  const stop = new AbortController(), { signal } = stop;
  for (const define of [defineButton, defineButtonGroup, defineIconButton, defineList, defineSelect, defineSwitch, defineTextField]) define();

  let { layout, states } = given;
  /** The figure's markup as the server last wrote it: what the next one is compared with. */
  let written = find<HTMLTemplateElement>('template[data-builder-markup]').content.firstElementChild as HTMLElement;
  let past: Frame[] = [], future: Frame[] = [];
  let chosen: string | null = null;
  let placing: Placed | null = null;
  const app = () => screen.querySelector<HTMLElement>('.property-app-window')!;
  const live = (id: string) => [...screen.querySelectorAll<HTMLElement>(`[data-node="${id}"]`)].find(node => node.getClientRects().length) ?? screen.querySelector<HTMLElement>(`[data-node="${id}"]`);
  const nextId = () => ids([layout, ...past, ...future].flatMap(one => [one.id, ...spotsOf(one).map(({ node }) => node.id)]))();

  // ---- The figure ----

  // The detail's own script, started again on what the figure now holds.
  let running = new AbortController();
  const run = () => {
    running.abort();
    running = new AbortController();
    if (layout.scaffold === 'list-detail') openPane(app(), running.signal);
  };
  void defineParts(screen).then(() => { if (!signal.aborted) run(); });

  let asked: AbortController | null = null, waiting = 0;
  const url = (api: string) => `${api}?layout=${encodeURIComponent(JSON.stringify(layout))}`;
  /** Draws the layout: its markup from the server, then only what changed. The newest answer wins. */
  async function draw(then?: () => void) {
    asked?.abort();
    const mine = asked = new AbortController();
    try {
      const response = await fetch(url(given.api.layout), { signal: mine.signal });
      if (!response.ok) throw new Error(String(response.status));
      const answer = await response.json() as { markup: string; states: Record<string, ComponentState> };
      const template = document.createElement('template');
      template.innerHTML = answer.markup;
      const next = template.content.firstElementChild as HTMLElement;
      // A component new to the figure has its element first, so it is never seen bare.
      await defineParts(template.content);
      if (mine.signal.aborted || signal.aborted) return;
      states = answer.states;
      patch(written, next, app());
      written = next;
      run();
      mark();
      then?.();
    } catch (error) {
      if (mine.signal.aborted || signal.aborted) return;
      console.error('Could not draw the layout', error);
      say('The layout could not be updated. Change it again to retry.');
    }
  }
  const mark = () => {
    for (const node of screen.querySelectorAll('[data-chosen]')) node.removeAttribute('data-chosen');
    if (chosen) for (const node of screen.querySelectorAll(`[data-node="${chosen}"]`)) node.setAttribute('data-chosen', '');
  };
  const say = (text: string) => { status.textContent = text; };

  // ---- Changing the layout ----

  const steps = () => {
    for (const [does, off] of [['undo', !past.length], ['redo', !future.length]] as const) palette.querySelector(`[data-builder-does="${does}"]`)!.toggleAttribute('disabled', off);
    const scaffold = palette.querySelector<HTMLElement & { value: string }>('[data-builder-app]')!;
    if (scaffold.value !== layout.scaffold) scaffold.value = layout.scaffold;
  };
  const shown = (next: Frame, then?: () => void, wait = 0) => {
    layout = next;
    if (chosen && !spotOf(layout, chosen)) chosen = null;
    steps();
    renewCode(url(given.api.code));
    clearTimeout(waiting);
    if (wait) waiting = window.setTimeout(() => void draw(then), wait); else void draw(then);
  };
  // Typing in one option is one step back.
  let typed = '';
  const change = (next: Frame, then?: () => void, typing = '') => {
    if (!typing || typing !== typed) { past = [...past.slice(-99), layout]; future = []; }
    typed = typing;
    shown(next, then, typing ? 150 : 0);
  };
  const stepBack = (from: Frame[], to: Frame[]) => {
    const before = from.pop();
    if (!before) return;
    to.push(layout);
    typed = '';
    placing = null;
    shown(before, () => show());
  };
  const undo = () => stepBack(past, future), redo = () => stepBack(future, past);

  /** Brings a node to sight where one pane shows at a time. */
  const reveal = (id: string) => {
    const spot = spotOf(layout, id);
    if (!spot) return;
    const outer = spot.frame === layout ? spot : spotsOf(layout).find(({ node }) => node === spot.frame);
    if (outer?.place.pane && !live(id)?.getClientRects().length) (app().querySelector(':scope > m-scaffold') as Shown | null)?.show?.(outer.place.id);
  };
  const pathOf = (id: string) => {
    const spot = spotOf(layout, id);
    if (!spot) return '';
    const around = spot.frame === layout ? '' : `${spotsOf(layout).find(({ node }) => node === spot.frame)?.place.name ?? ''} › `;
    return around + spot.place.name;
  };
  function place(target: Target, index?: number) {
    if (!placing) return;
    const next = nextId();
    const node: BuiltNode | undefined = 'part' in placing ? { id: next, part: placing.part, options: {} }
      : 'scaffold' in placing ? startOf(placing.scaffold, (() => { let first = Number(next.slice(1)); return () => `n${first++}`; })())
      : spotOf(layout, placing.move)?.node;
    placing = null;
    if (!node) return show();
    chosen = node.id;
    change(withNode(layout, target, node, index), () => { reveal(node.id); show(true); say(nameOf(node) === target.name ? `${target.name} placed.` : `${nameOf(node)} placed: ${target.name}.`); });
  }
  const pick = (what: Placed | null) => { placing = what; show(true); };
  const choose = (id: string | null, focus = false) => { placing = null; chosen = id; typed = ''; mark(); show(focus); if (id) reveal(id); };

  // ---- The panel ----

  const icon = (name: string) => given.icons[name] ?? '';
  const iconOf = (node: BuiltNode) => icon(isFrame(node) ? SCAFFOLDS[node.scaffold].icon : PARTS[node.part].icon);
  const row = (value: string, name: string, line: string, symbol: string) => make('m-list-item', { value, 'supporting-text': line, 'leading-icon': symbol }, name);
  /** What a scaffold holds, in reading order. */
  const contents = (frame: Frame) => {
    // Of one choice: a list of none has nothing to press.
    const list = make('m-list', { selection: 'single', 'aria-label': 'What it holds', 'data-builder-list': 'choose' });
    for (const { node } of spotsOf(frame)) {
      const state = states[node.id] ?? {};
      const words = [state.title, state.text, state.label, state.headline].find(value => typeof value === 'string' && value);
      list.append(row(node.id, nameOf(node), words ? `${pathOf(node.id)} · ${words}` : pathOf(node.id), iconOf(node)));
    }
    return list.childElementCount ? list : make('p', { class: 'playground__builder-note' }, 'Nothing yet. Drag a component to the app, or press one.');
  };
  const button = (does: string, text: string, symbol: string, off = false) => make('m-button', { variant: 'outlined', size: 'xs', icon: icon(symbol), 'data-builder-does': does, ...(off ? { disabled: true } : {}) }, text);
  function show(focus = false) {
    const head = title.parentElement!;
    head.querySelector('m-icon-button')?.remove();
    const spot = chosen ? spotOf(layout, chosen) : undefined;
    if (placing || spot) head.prepend(make('m-icon-button', { icon: icon('arrowBack'), 'icon-directional': true, size: 's', 'aria-label': placing ? 'Cancel' : 'The whole layout', 'data-builder-does': 'back' }));
    say('');
    const parts: Element[] = [];
    if (placing) {
      const targets = targetsOf(layout, placing);
      const name = 'part' in placing ? PARTS[placing.part].name : 'scaffold' in placing ? SCAFFOLDS[placing.scaffold].name : nameOf(spotOf(layout, placing.move)!.node);
      title.textContent = `Place the ${name.toLowerCase()}`;
      if (targets.length) {
        const list = make('m-list', { selection: 'single', 'aria-label': 'Where it can go', 'data-builder-list': 'place' });
        targets.forEach((target, index) => list.append(row(String(index), target.name, target.replaces ? `In place of: ${target.replaces.toLowerCase()}` : target.holds ? 'Under what it holds' : 'Empty', icon('add'))));
        parts.push(list);
      } else parts.push(make('p', { class: 'playground__builder-note' }, 'No place of this layout takes it. Put a module in a pane first: it has places of its own.'));
      places.show(targets);
    } else {
      places.hide();
      if (spot) {
        const { node, index, frame, place: at } = spot, held = frame.places[at.id]!;
        title.textContent = nameOf(node);
        parts.push(make('p', { class: 'playground__builder-note' }, pathOf(node.id)));
        parts.push(isFrame(node) ? contents(node) : rows.of(node.part, states[node.id] ?? {}));
        const actions = make('div', { class: 'playground__builder-row' });
        if (held.length > 1) actions.append(button('up', 'Up', 'arrowUpward', index === 0), button('down', 'Down', 'arrowDownward', index === held.length - 1));
        if (targetsOf(layout, { move: node.id }).length) actions.append(button('move', 'Move', 'layers'));
        actions.append(button('remove', 'Remove', 'delete'));
        parts.push(actions);
      } else {
        title.textContent = 'Layout';
        parts.push(contents(layout));
      }
    }
    body.replaceChildren(...parts);
    body.scrollTop = 0;
    if (focus) title.focus({ preventScroll: true });
  }
  const rows = optionRows(body, part => panel.querySelector<HTMLTemplateElement>(`template[data-options-of="${part}"]`)!, (key, value, typing) => {
    const node = chosen ? spotOf(layout, chosen)?.node : undefined;
    if (!node || isFrame(node)) return;
    const options: Options = { ...node.options, [key]: value };
    change(withOptions(layout, node.id, options), () => { if (chosen === node.id) rows.follow(states[node.id] ?? {}); }, typing ? `${node.id} ${key}` : '');
  }, signal);
  const places = dropPlaces(block, viewport, live, (target, index) => place(target, index));
  signal.addEventListener('abort', () => places.destroy());

  panel.addEventListener('activate', event => {
    const list = (event.target as Element).closest<HTMLElement>('[data-builder-list]'), value = (event as CustomEvent<{ value: string }>).detail?.value;
    if (!list || value === undefined) return;
    if (list.dataset.builderList === 'choose') choose(value, true);
    else if (placing) { const target = targetsOf(layout, placing)[Number(value)]; if (target) place(target); }
  }, { signal });

  const does: Record<string, () => void> = {
    undo, redo,
    clear: () => { chosen = placing = null; change(startOf(layout.scaffold, ids([nextId()]), true), () => show()); },
    back: () => { if (placing) pick(null); else choose(null, true); },
    up: () => shift(-1), down: () => shift(2),
    move: () => { if (chosen) pick({ move: chosen }); },
    remove: () => { if (!chosen) return; const name = nameOf(spotOf(layout, chosen)!.node), id = chosen; chosen = null; change(without(layout, id), () => { show(true); say(`${name} removed.`); }); },
  };
  const shift = (by: number) => {
    const spot = chosen ? spotOf(layout, chosen) : undefined;
    if (spot) change(withNode(layout, { frame: spot.frame.id, place: spot.place }, spot.node, spot.index + by), () => show());
  };
  const pressed = (event: Event, selector: string) => event.composedPath().find((node): node is HTMLElement => node instanceof HTMLElement && node.matches(selector));

  // ---- The palette: a press picks a component up, a drag takes it to its place ----

  const whatOf = (from: HTMLElement): Placed => from.dataset.addPart ? { part: from.dataset.addPart as PartId } : { scaffold: from.dataset.addScaffold as ScaffoldId };
  let drag: { id: number; x: number; y: number; from: HTMLElement; ghost: HTMLElement | null } | null = null, dragged = false;
  const letGo = () => { drag?.ghost?.remove(); drag = null; delete block.dataset.builderDrags; };
  palette.addEventListener('pointerdown', event => {
    dragged = false;
    const from = pressed(event, '[data-add-part], [data-add-scaffold]');
    // A finger scrolls the page; it presses the component, then its place.
    if (from && event.button === 0 && event.pointerType !== 'touch') drag = { id: event.pointerId, x: event.clientX, y: event.clientY, from, ghost: null };
  }, { signal });
  window.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.ghost) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
      dragged = true;
      palette.setPointerCapture(event.pointerId);
      block.dataset.builderDrags = '';
      drag.ghost = make('div', { class: 'playground__builder-ghost', 'aria-hidden': 'true' }, drag.from.textContent!.trim());
      block.append(drag.ghost);
      pick(whatOf(drag.from));
    }
    const box = block.getBoundingClientRect();
    drag.ghost.style.translate = `${event.clientX - box.left + 12}px ${event.clientY - box.top + 12}px`;
    places.over(event.clientX, event.clientY);
  }, { signal });
  window.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    const dropped = drag.ghost ? places.at(event.clientX, event.clientY) : null, wasDrag = !!drag.ghost;
    letGo();
    if (dropped) place(dropped.target, dropped.index); else if (wasDrag) pick(null);
  }, { signal });
  window.addEventListener('pointercancel', event => { if (drag?.id === event.pointerId) { const wasDrag = !!drag.ghost; letGo(); if (wasDrag) pick(null); } }, { signal });
  block.addEventListener('click', event => {
    const control = pressed(event, '[data-builder-does]');
    if (control) { if (!control.hasAttribute('disabled')) does[control.dataset.builderDoes!]?.(); return; }
    const from = pressed(event, '[data-add-part], [data-add-scaffold]');
    if (from && !dragged) pick(whatOf(from));
  }, { signal });
  palette.querySelector('[data-builder-app]')!.addEventListener('change', event => {
    const scaffold = (event.target as HTMLElement & { value: string }).value as ScaffoldId;
    if (scaffold === layout.scaffold || SCAFFOLDS[scaffold]?.kind !== 'app') return;
    chosen = placing = null;
    change(startOf(scaffold, (() => { let first = Number(nextId().slice(1)); return () => `n${first++}`; })()), () => { show(); say('The layout starts again. Undo brings the last one back.'); });
  }, { signal });

  // A press in the app chooses what it is on; the app takes it as well.
  screen.addEventListener('click', event => {
    const node = pressed(event, '[data-node]');
    choose(node && node.dataset.node !== layout.id ? node.dataset.node! : null);
  }, { signal });
  block.addEventListener('keydown', event => {
    const typing = event.composedPath().some(node => node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement);
    if (event.key === 'Escape' && placing && !event.defaultPrevented) { letGo(); pick(null); }
    else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !typing) { event.preventDefault(); if (event.shiftKey) redo(); else undo(); }
  }, { signal });

  // A layout the server wrote is one the model reads: a fault here is one of the two's.
  if (!readLayout(layout)) console.error('The first layout is not one the builder reads');
  show();
  return () => { stop.abort(); running.abort(); asked?.abort(); clearTimeout(waiting); letGo(); };
}
