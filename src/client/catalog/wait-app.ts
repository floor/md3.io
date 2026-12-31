// How the apps of the loading indicator's and the progress page wait (src/server/wait-screens.ts): each opens on its wait,
// gives its result, and starts over, so the page always has one to show. From the first press it is the visitor's: it
// starts again only when asked. With reduced motion nothing runs until then.
import { symbols } from '../../shared/icons';
import { $, buttonOf, paneOf, pressed, rowOf } from './app-rows';

interface App {
  scene: HTMLElement; signal: AbortSignal;
  /** Runs `then` after a time, and once the photos of `shows` can be drawn; the last asked for takes the place of the one before. */
  after: (time: number, then: () => void, shows?: Element) => void;
  /** Stops what was to come. */
  halt: () => void;
  /** Starts over after a rest, unless the visitor has taken over. */
  again: (time: number, then: () => void) => void;
  /** The presses, by what the button does (`data-does`). */
  on: (does: Record<string, (button: HTMLElement) => void>) => void;
}
type Progress = HTMLElement & { value: number };

/** The photos of a part, ready to be drawn: they come in whole. One that does not come does not hold the others for long. */
const drawn = (part: Element) => Promise.race([new Promise(done => setTimeout(done, 4000)), Promise.all([...part.querySelectorAll('img')].map(image => { image.loading = 'eager'; return image.decode().catch(() => {}); }))]);
/** Shows the parts of one state. */
const show = (scene: HTMLElement, state: string) => { for (const part of scene.querySelectorAll<HTMLElement>('[data-state]')) part.hidden = part.dataset.state !== state; };
const text = (element: Element, value: string) => { if (element.textContent !== value) element.textContent = value; };

const look = ({ scene, after, halt, again, on }: App) => {
  const photos = [...scene.querySelectorAll<HTMLElement>('[data-look]')], found = $(scene, '[data-found]'), says = $(scene, '[data-says]');
  let at = 0;
  // A button goes with its state; the one that takes its place takes its focus.
  const say = (state: string, name: string, about: string) => {
    const held = scene.querySelector('[data-state]:focus-within');
    text(found, name); text(says, about); show(scene, state);
    if (held) scene.querySelector<HTMLElement>(`[data-state="${state}"] m-button`)?.focus({ preventScroll: true });
  };
  const start = () => {
    photos.forEach((photo, index) => { photo.hidden = index !== at; });
    say('wait', 'Looking at your photo', 'It takes a moment');
    after(3200, () => { say('done', photos[at]!.dataset.look!, photos[at]!.dataset.about!); again(4200, other); }, $(scene, '.property-look__view'));
  };
  const other = () => { at = (at + 1) % photos.length; start(); };
  on({ start, other, cancel: () => { halt(); say('off', 'Not looked up', 'Your photo is still here'); } });
  return start;
};

const TIMES = ['19:00', 'Full', '19:30', '20:15', '18:45', '21:00', '20:30', 'Full', '19:45', '20:00', '21:15'];
const tables = ({ scene, after, again, on }: App) => {
  const rows = [...$(scene, 'm-list').children];
  let turn = 0;
  const start = () => {
    show(scene, 'wait');
    after(2800, () => {
      turn++;
      rows.forEach((row, index) => row.setAttribute('trailing-text', TIMES[(index + turn * 3) % TIMES.length]!));
      show(scene, 'done');
      again(3200, start);
    });
  };
  on({ start });
  return start;
};

const recipes = ({ scene, after, again, on }: App) => {
  const list = $(scene, 'm-list'), more = [...$<HTMLTemplateElement>(scene, 'template[data-more]').content.children];
  let added: Element[] = [];
  const load = () => after(3200, () => { added = more.map(row => row.cloneNode(true) as Element); list.append(...added); show(scene, 'done'); again(3600, start); });
  const start = () => { for (const row of added) row.remove(); added = []; show(scene, 'wait'); paneOf(list)?.scrollTo({ top: 0 }); load(); };
  on({ start });
  // Nothing to press while it waits: it ends its first wait with reduced motion too.
  load();
  return () => {};
};

const albums = ({ scene, signal, after, again }: App) => {
  const rail = $<HTMLElement & { value: string }>(scene, '[data-albums]'), names = [...scene.querySelectorAll<HTMLElement>('[data-album]')];
  const open = (name: string) => {
    for (const album of names) album.hidden = true;
    $(scene, 'm-app-bar').setAttribute('headline', name);
    show(scene, 'wait');
    const opened = names.find(album => album.dataset.album === name)!;
    after(2600, () => {
      show(scene, 'done');
      for (const album of names) album.hidden = album.dataset.album !== name;
      const next = names[(names.findIndex(album => album.dataset.album === name) + 1) % names.length]!.dataset.album!;
      again(3200, () => { rail.value = next; open(next); });
    }, opened);
  };
  rail.addEventListener('change', event => open((event as CustomEvent<{ value: string }>).detail.value), { signal });
  return () => open(rail.value || names[0]!.dataset.album!);
};

/** Work in uneven steps, as a transfer has: `moved` at each, `done` at its end. It can wait and go on. */
const transfer = ({ after, halt }: App, progress: Progress, { step, moved, done }: { step: () => number; moved: (value: number) => void; done: () => void }) => {
  let value = 0;
  const set = (to: number) => { value = to; progress.value = to; moved(to); };
  const go = () => after(240 + Math.random() * 360, () => {
    if (!document.hidden) set(Math.min(100, value + step()));
    if (value === 100) after(700, done); else go();
  });
  return { go, hold: halt, set, from: (start: number) => { set(start); go(); } };
};

const photos = (app: App) => {
  const { scene, halt, again, on } = app, progress = $<Progress>(scene, 'm-progress'), pictures = [...scene.querySelectorAll('.property-task__photos img')];
  const task = $(scene, '[data-task]'), left = $(scene, '[data-left]'), main = $(scene, '[data-does="pause"]'), cancel = $(scene, '[data-does="cancel"]');
  const label = (name: string, value: string) => { text(task, name); text(main, value); };
  // Cancel goes with the upload; the button next to it takes its focus.
  const ended = (name: string) => { label(name, 'Upload again'); if (cancel.matches(':focus-within, :focus')) main.focus({ preventScroll: true }); cancel.hidden = true; };
  const upload = transfer(app, progress, {
    step: () => 1 + Math.random() * 5,
    moved: value => {
      const sent = Math.floor(value / 100 * pictures.length + 0.001);
      pictures.forEach((picture, index) => picture.classList.toggle('is-sent', index < sent));
      text(left, `${sent} of ${pictures.length} sent`);
    },
    done: () => { ended(`${pictures.length} photos uploaded`); again(2600, start); },
  });
  const start = () => { label(`Uploading ${pictures.length} photos`, 'Pause'); cancel.hidden = false; upload.from(0); };
  on({
    pause: () => {
      if (main.textContent === 'Pause') { halt(); label('Upload paused', 'Resume'); }
      else if (main.textContent === 'Resume') { label(`Uploading ${pictures.length} photos`, 'Pause'); upload.go(); }
      else start();
    },
    cancel: () => { halt(); upload.set(0); ended('Upload cancelled'); },
  });
  // The page has it on its way (its value in the code).
  return () => upload.from(Number(progress.getAttribute('value')) || 0);
};

const maps = (app: App) => {
  const { scene, halt, again, on } = app, progress = $<Progress>(scene, 'm-progress'), rows = [...$(scene, 'm-list').children];
  const task = $(scene, '[data-task]'), left = $(scene, '[data-left]'), main = $(scene, '[data-does="pause"]'), skip = $(scene, '[data-does="cancel"]');
  const size = (row: Element) => Number(row.getAttribute('data-size')), says = (row: Element, what: string) => row.setAttribute('supporting-text', `${size(row)} MB · ${what}`);
  let at = 0;
  // The drawing shows as far as its own part has come.
  const drawing = $<HTMLElement>(scene, '[data-map]'), draw = (value: number) => { if (!at) drawing.style.setProperty('--here', `${value}%`); };
  const next = (from = 0) => {
    const row = rows[at];
    draw(from);
    if (!row && skip.matches(':focus-within, :focus')) main.focus({ preventScroll: true });
    skip.hidden = !row;
    if (!row) { text(task, 'Rome is on this phone'); text(left, 'It opens without a connection'); text(main, 'Update'); return again(3600, restart); }
    says(row, 'Downloading');
    text(task, row.getAttribute('headline')!);
    text(main, 'Pause');
    download.from(from);
  };
  const download = transfer(app, progress, {
    step: () => 2 + Math.random() * 6,
    moved: value => { const row = rows[at]; draw(value); if (row) text(left, `${Math.round(size(row) * value / 100)} of ${size(row)} MB`); },
    done: () => { says(rows[at]!, 'On this phone'); at++; next(); },
  });
  const restart = () => { at = 0; for (const row of rows) says(row, 'Waiting'); next(); };
  on({
    pause: () => {
      if (main.textContent === 'Pause') { halt(); text(main, 'Resume'); says(rows[at]!, 'Paused'); }
      else if (main.textContent === 'Resume') { text(main, 'Pause'); says(rows[at]!, 'Downloading'); download.go(); }
      else restart();
    },
    cancel: () => { halt(); says(rows[at]!, 'Skipped'); at++; next(); },
  });
  return () => next(Number(progress.getAttribute('value')) || 0);
};

const episodes = ({ scene, signal, on }: App) => {
  const list = $(scene, 'm-list'), running = new Map<string, number>();
  signal.addEventListener('abort', () => { for (const timer of running.values()) clearTimeout(timer); });
  const nameOf = (row: Element) => row.getAttribute('value')!;
  // A circle is in its row only while the episode comes down: the button's own neighbour.
  const circleOf = (row: Element) => buttonOf(row)!.parentElement!.querySelector<Progress>('m-progress');
  const model = circleOf(list.children[0]!)!.cloneNode(true) as Progress;
  const wear = (row: Element, icon: keyof typeof symbols, label: string, says = '') => {
    const button = buttonOf(row)!;
    button.setAttribute('icon', symbols[icon]);
    button.setAttribute('aria-label', `${label} ${nameOf(row)}`);
    row.setAttribute('supporting-text', `${row.getAttribute('data-length')}${says}`);
  };
  const stop = (row: Element) => { clearTimeout(running.get(nameOf(row))); running.delete(nameOf(row)); circleOf(row)?.remove(); };
  const start = (row: Element, value = 0) => {
    let circle = circleOf(row);
    if (!circle) {
      circle = model.cloneNode(true) as Progress;
      circle.setAttribute('value', String(value));
      circle.setAttribute('aria-label', `Downloading ${nameOf(row)}`);
      buttonOf(row)!.before(circle);
    }
    wear(row, 'close', 'Stop', ' · Downloading');
    const go = () => running.set(nameOf(row), window.setTimeout(() => {
      value = Math.min(100, value + 2 + Math.random() * 7);
      circle.value = value;
      if (value < 100) return go();
      stop(row);
      wear(row, 'delete', 'Remove', ' · Downloaded');
    }, 260 + Math.random() * 300));
    go();
  };
  on({ download: button => {
    const row = rowOf(button);
    if (circleOf(row)) { stop(row); wear(row, 'download', 'Download'); }
    else if (button.getAttribute('aria-label')!.startsWith('Remove')) wear(row, 'download', 'Download');
    else start(row);
  } });
  // The page opens on two of them under way.
  return () => { start(list.children[0]!, 60); start(list.children[1]!, 15); };
};

const article = (app: App) => {
  const { scene, after, again, on } = app, progress = $<Progress>(scene, 'm-progress'), page = $(scene, '[data-page]'), edge = $(scene, '.property-wait__edge');
  const load = transfer(app, progress, { step: () => 4 + Math.random() * 12, moved: () => {}, done: () => after(0, () => { edge.hidden = true; page.hidden = false; again(4200, start); }, page) });
  // First only that it loads; then, once its size is known, how far it is.
  const start = () => {
    page.hidden = true;
    edge.hidden = false;
    progress.setAttribute('indeterminate', '');
    after(2600, () => { progress.removeAttribute('indeterminate'); load.from(6); });
  };
  on({ start });
  return start;
};

const APPS: Record<string, (app: App) => () => void> = { look, tables, recipes, albums, photos, maps, episodes, article };

/** Brings the apps of a figure to life; returns its undo. */
export const runWaitApp = (visual?: Element): void | (() => void) => {
  const scene = visual?.querySelector<HTMLElement>('[data-wait-app]');
  if (!scene) return;
  void import('./scaffold').then(screen => screen.define(scene));
  void import('./app-bar').then(bar => bar.define());
  void import('./icon-button').then(button => button.define(visual));
  void import('./button').then(button => button.define(visual));
  if (scene.querySelector('m-list')) void import('./list').then(list => list.define());
  if (scene.querySelector('m-navigation-rail')) void import('./navigation-rail').then(rail => rail.define(scene));
  const stop = new AbortController(), { signal } = stop;
  let timer = 0, own = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const halt = () => { clearTimeout(timer); timer = 0; };
  const after: App['after'] = (time, then, shows) => {
    halt();
    const ready = shows && drawn(shows), mine = timer = window.setTimeout(() => {
      if (ready) void ready.then(() => { if (timer === mine) then(); });
      else then();
    }, time);
  };
  signal.addEventListener('abort', halt);
  scene.addEventListener('click', () => { own = true; }, { signal, capture: true });
  const start = APPS[scene.dataset.waitApp!]!({ scene, signal, after, halt, again: (time, then) => { if (!own) after(time, () => { if (!own) then(); }); },
    on: does => scene.addEventListener('click', event => { const button = pressed(event, '[data-does]'); if (button) does[button.dataset.does!]?.(button); }, { signal }) });
  if (!own) start();
  return () => stop.abort();
};
