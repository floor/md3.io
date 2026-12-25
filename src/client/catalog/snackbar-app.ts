// What a press does in the snackbar page's apps (src/server/snackbar-screens.ts). An app does the thing, then tells its
// snackbar (snackbar.ts) what to say and how to take it back.
import { symbols } from '../../shared/icons';

/** What the snackbar says next. `queued`: after the one shown; else in its place, as newer news. */
export interface Say { message: string; action?: string; onAction?: () => void; queued?: boolean }
export const SAY = 'catalog-snackbar-say', ACTION = 'catalog-snackbar-action';

type Tabs = HTMLElement & { value: string };
type Button = HTMLElement & { selected: boolean };

interface App { scene: HTMLElement; signal: AbortSignal; say: (what: Say) => void; onFirst: (undo: () => void) => void }
const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, selector: string) => root.querySelector<T>(selector)!;
/** What was pressed, on the event's path: a list takes its rows' buttons into its own root. */
const pressed = (event: Event, selector: string) => event.composedPath().find((node): node is HTMLElement => node instanceof HTMLElement && node.matches(selector)) ?? null;
/** The row a button belongs to, by the name it carries (`data-row`), and a row's button. */
const rowNamed = (list: Element, value: string) => [...list.children].find(child => child.getAttribute('value') === value);
const rowOf = (button: HTMLElement) => rowNamed(button.closest('m-list') ?? (button.getRootNode() as ShadowRoot).host, button.dataset.row!)!;
const buttonOf = (row: Element) => row.querySelector<Button>('m-icon-button')
  ?? row.parentElement?.shadowRoot?.querySelector<Button>(`m-icon-button[data-row="${CSS.escape(row.getAttribute('value')!)}"]`) ?? null;

/** Puts an element back before what followed it, or at the end. */
const putBack = (parent: Element, item: Element, before: Element | null) => parent.insertBefore(item, before?.parentElement === parent ? before : null);
/** The line that stands in for an empty list. */
const empty = (list: Element) => { const none = list.parentElement?.querySelector<HTMLElement>('[data-none]'); if (none) none.hidden = list.childElementCount > 0; };
/** A row leaves its list; the row after it, or the one before, takes the focus its button had. */
const takeOut = (row: Element, button: HTMLElement) => {
  const list = row.parentElement!, before = row.nextElementSibling, near = before ?? row.previousElementSibling, focused = button.matches(':focus-within, :focus');
  row.remove();
  empty(list);
  if (focused && near) buttonOf(near)?.focus({ preventScroll: true });
  return () => { putBack(list, row, before); empty(list); };
};

/** Destinations and the part of the app each shows. */
const tabbed = ({ scene, signal }: App) => {
  const tabs = $<Tabs>(scene, '[data-tabs]');
  const show = (value: string) => {
    for (const part of scene.querySelectorAll<HTMLElement>('[data-tab]')) {
      part.hidden = part.dataset.tab !== value;
      if (!part.hidden) $(scene, 'm-app-bar').setAttribute('headline', part.dataset.title!);
    }
  };
  tabs.addEventListener('change', event => show((event as CustomEvent<{ value: string }>).detail.value), { signal });
  // A destination pressed before this ran.
  if (tabs.value) show(tabs.value);
  return (value: string) => { tabs.value = value; show(value); };
};

/** What the photo's toolbar marks, and what the snackbar says of it. */
const MARKS: Record<string, [on: string, off: string]> = { Favorite: ['Added to favorites', 'Removed from favorites'], 'Add to Summer': ['Added to Summer', 'Removed from Summer'] };
const photos = ({ scene, signal, say, onFirst }: App) => {
  const view = $(scene, '.property-photo-view'), grid = $(scene, '[data-photos-grid]'), all = $(grid, '.property-saved__grid');
  const scaffold = $(scene, ':scope > m-scaffold'), bar = $(scaffold, ':scope > m-app-bar');
  const button = (label: string) => scene.querySelector<Button>(`m-toolbar m-icon-button[aria-label="${label}"]`);
  const marked = new Set<string>(), key = (photo: HTMLElement, label: string) => `${photo.dataset.photo} ${label}`;
  const pictures = () => [...view.querySelectorAll<HTMLElement>('[data-photo]')], shown = () => pictures().find(photo => !photo.hidden);
  const show = (photo?: HTMLElement) => {
    for (const each of pictures()) each.hidden = each !== photo;
    $(view, '[data-none]').hidden = !!photo;
    bar.setAttribute('headline', photo?.dataset.title ?? 'Photos');
    for (const label of Object.keys(MARKS)) { const own = button(label); if (own) own.selected = !!photo && marked.has(key(photo, label)); }
  };
  const open = (on: boolean) => {
    grid.hidden = !on;
    scaffold.inert = on;
    $(scene, on ? '[data-photos-back]' : '[data-photos-all]').focus({ preventScroll: true });
  };
  const remove = (photo: HTMLElement) => {
    const small = $(all, `[data-open-photo="${photo.dataset.photo}"]`), before = photo.nextElementSibling, smallBefore = small.nextElementSibling;
    const next = (before?.matches('[data-photo]') ? before : photo.previousElementSibling) as HTMLElement | null;
    photo.remove();
    small.remove();
    show(next ?? undefined);
    return () => { putBack(view, photo, before); putBack(all, small, smallBefore); show(photo); };
  };
  // The page opens on a photo just deleted, so its Undo has one to bring back.
  onFirst(remove(pictures()[0]!));
  const mark = (photo: HTMLElement, label: string, on: boolean) => {
    marked[on ? 'add' : 'delete'](key(photo, label));
    if (shown() === photo) button(label)!.selected = on;
  };
  scene.addEventListener('click', event => {
    const opened = pressed(event, '[data-open-photo]');
    if (opened) { show(pictures().find(photo => photo.dataset.photo === opened.dataset.openPhoto)); return open(false); }
    if (pressed(event, '[data-photos-all]')) return open(true);
    if (pressed(event, '[data-photos-back]')) return open(false);
    const label = pressed(event, 'm-toolbar m-icon-button')?.getAttribute('aria-label'), photo = shown();
    if (!label || !photo) return;
    if (label === 'Delete') return say({ message: 'Photo moved to the bin', action: 'Undo', onAction: remove(photo) });
    const says = MARKS[label];
    if (!says) return;
    const on = !marked.has(key(photo, label));
    // After the button's own toggle.
    requestAnimationFrame(() => mark(photo, label, on));
    say({ message: says[on ? 0 : 1], action: 'Undo', onAction: () => mark(photo, label, !on) });
  }, { signal });
};

const inbox = ({ scene, signal, say, onFirst }: App) => {
  const list = $(scene, 'm-list'), editor = $(scene, '[data-editor]'), scaffold = $(scene, ':scope > m-scaffold'), compose = $(scene, '[data-compose]');
  const first = $<HTMLTemplateElement>(scene, 'template[data-first]').content.firstElementChild!.cloneNode(true) as Element;
  onFirst(() => { putBack(list, first, list.children[1] ?? null); empty(list); });
  const fields = [...editor.querySelectorAll<HTMLElement & { value: string }>('m-text-field')];
  const write = (open: boolean) => {
    editor.hidden = !open;
    scaffold.inert = compose.inert = open;
    (open ? fields[0] : compose)?.focus({ preventScroll: true });
  };
  editor.addEventListener('keydown', event => { if (event.key === 'Escape') write(false); }, { signal });
  scene.addEventListener('click', event => {
    const button = pressed(event, '[data-archive]');
    if (button) return say({ message: 'Message archived', action: 'Undo', onAction: takeOut(rowOf(button), button) });
    if (pressed(event, '[data-compose]')) { for (const field of fields) field.value = ''; write(true); }
    if (pressed(event, '[data-editor-close]')) write(false);
    if (pressed(event, '[data-editor-send]')) { write(false); say({ message: 'Message sent', action: 'Undo', onAction: () => write(true) }); }
  }, { signal });
};

const recipes = (app: App) => {
  const { scene, signal, say, onFirst } = app, go = tabbed(app);
  const all = $(scene, '[data-tab="all"] m-list'), kept = $(scene, '[data-tab="kept"] m-list');
  const keep = (value: string, on: boolean) => {
    const source = rowNamed(all, value)!, own = rowNamed(kept, value), heart = buttonOf(source)!;
    heart.selected = on;
    if (!on) own?.remove();
    else if (!own) {
      const copy = source.cloneNode(true) as Element;
      const own = heart.cloneNode(true) as Element;
      own.toggleAttribute('selected', true);
      copy.replaceChildren(own);
      kept.prepend(copy);
    }
    empty(kept);
  };
  onFirst(() => go('kept'));
  scene.addEventListener('click', event => {
    const button = pressed(event, '[data-keep]');
    if (!button) return;
    const value = button.dataset.row!, on = !rowNamed(kept, value);
    requestAnimationFrame(() => keep(value, on));
    say(on ? { message: 'Added to favorites', action: 'View', onAction: () => go('kept') } : { message: 'Removed from favorites', action: 'Undo', onAction: () => keep(value, true) });
  }, { signal });
};

const files = (app: App) => {
  const { scene, signal, say, onFirst } = app;
  tabbed(app);
  const all = $(scene, '[data-tab="all"] m-list'), bin = $(scene, '[data-tab="bin"] m-list');
  /** Moves a row to the other list, its button now the way back; returns the way back. */
  const move = (row: Element, button: HTMLElement) => {
    const back = takeOut(row, button), toBin = !button.getAttribute('aria-label')!.startsWith('Restore'), name = row.getAttribute('headline')!;
    const wear = (binned: boolean) => { button.setAttribute('icon', binned ? symbols.undo : symbols.delete); button.setAttribute('aria-label', `${binned ? 'Restore' : 'Delete'} ${name}`); };
    wear(toBin);
    (toBin ? bin : all).prepend(row);
    empty(toBin ? bin : all);
    return () => { const from = row.parentElement; wear(!toBin); back(); if (from) empty(from); };
  };
  onFirst(() => { const row = bin.firstElementChild; if (row) { move(row, buttonOf(row)!); } });
  scene.addEventListener('click', event => {
    const button = pressed(event, '[data-bin]');
    if (!button) return;
    const row = rowOf(button), name = row.getAttribute('headline'), deleted = button.getAttribute('aria-label')!.startsWith('Delete');
    say({ message: deleted ? `${name} moved to the bin` : `${name} restored`, action: 'Undo', onAction: move(row, button) });
  }, { signal });
};

const profile = ({ scene, signal, say }: App) => {
  const save = $(scene, '[data-save]');
  const label = (text: string) => { if (save.textContent !== text) save.textContent = text; };
  save.addEventListener('click', () => { label('Saved'); say({ message: 'Profile saved' }); }, { signal });
  scene.addEventListener('input', () => label('Save'), { signal });
};

const maps = ({ scene, signal, say }: App) => {
  const timers = new Set<number>();
  signal.addEventListener('abort', () => { for (const timer of timers) clearTimeout(timer); });
  const wear = (button: HTMLElement, icon: keyof typeof symbols, label: string, busy = false) => { button.setAttribute('icon', symbols[icon]); button.setAttribute('aria-label', label); button.toggleAttribute('disabled', busy); };
  const download = (button: HTMLElement, wait: number) => {
    const row = rowOf(button), city = row.getAttribute('headline')!, size = row.getAttribute('data-size') ?? row.getAttribute('supporting-text')!;
    row.setAttribute('data-size', size);
    row.setAttribute('supporting-text', `${size} · Downloading`);
    wear(button, 'hourglassBottom', `Downloading ${city}`, true);
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      row.setAttribute('supporting-text', `${size} · On this phone`);
      wear(button, 'delete', `Remove ${city}`);
      say({ message: `${city} is ready to use offline`, queued: true });
    }, wait);
    timers.add(timer);
  };
  scene.addEventListener('click', event => {
    if (pressed(event, '[data-download-all]')) {
      [...$(scene, 'm-list').children].map(row => buttonOf(row)!).filter(button => button.getAttribute('aria-label')!.startsWith('Download ')).forEach((button, index) => download(button, 1200 + index * 500));
      return;
    }
    const button = pressed(event, '[data-download]');
    if (!button || button.hasAttribute('disabled')) return;
    const row = rowOf(button), city = row.getAttribute('headline')!;
    if (button.getAttribute('aria-label')!.startsWith('Download ')) return download(button, 1500);
    row.setAttribute('supporting-text', row.getAttribute('data-size')!);
    wear(button, 'download', `Download ${city}`);
  }, { signal });
};

const APPS: Record<string, (app: App) => void> = { photos, inbox, recipes, files, profile, maps };

/** Runs the app of a figure; returns its undo. */
export const runSnackbarApp = (scene: HTMLElement): (() => void) => {
  const stop = new AbortController(), figure = $(scene, 'md3-catalog-snackbar-figure');
  // The action of the snackbar the page opens with, then of the one shown.
  let first: (() => void) | undefined;
  scene.addEventListener(ACTION, () => { const act = first; first = undefined; act?.(); }, { signal: stop.signal });
  APPS[scene.dataset.snackApp!]?.({ scene, signal: stop.signal, onFirst: act => { first = act; },
    say: what => { first = undefined; figure.dispatchEvent(new CustomEvent<Say>(SAY, { detail: what })); } });
  return () => stop.abort();
};
