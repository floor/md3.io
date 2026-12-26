// What a choice does in the menu page's apps (src/server/menu-screens.ts). Each opens with its menu open.
import { symbols } from '../../shared/icons';
import { $, buttonOf, pressed, rowNamed } from './app-rows';
import { MENU_CHOICE, MENU_OPEN, type MenuOpen } from './menu-over';

interface App { scene: HTMLElement; signal: AbortSignal }
/** What a choice does, by the item's value, with the button its menu opened from. */
type Choices = (value: string, opener: HTMLElement) => void;

const photo = ({ scene }: App): Choices => {
  const photos = [...scene.querySelectorAll('figure')];
  return value => {
    const at = photos.findIndex(figure => !figure.hidden), figure = photos[at]!, image = $<HTMLImageElement>(figure, 'img');
    if (value === 'rotate') {
      const turns = Number(image.dataset.turns ?? 0) + 1;
      image.dataset.turns = String(turns);
      image.classList.toggle('is-across', turns % 2 === 1);
      image.style.rotate = `${turns * 90}deg`;
    } else if (value === 'delete') {
      // The next one; after the last, the first again.
      const next = photos[(at + 1) % photos.length]!;
      figure.hidden = true;
      next.hidden = false;
      $(scene, 'm-app-bar').setAttribute('headline', next.dataset.title!);
    } else image.classList.toggle(`is-${value}`);
  };
};

const seconds = (row: Element) => row.getAttribute('trailing-text')!.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
const songs = ({ scene }: App): Choices => {
  const list = $(scene, 'm-list'), added = [...list.children], by = (name: string) => (a: Element, b: Element) => a.getAttribute(name)!.localeCompare(b.getAttribute(name)!);
  const orders: Record<string, (a: Element, b: Element) => number> = { added: () => 0, title: by('headline'), artist: by('supporting-text'), longest: (a, b) => seconds(b) - seconds(a) };
  return value => list.append(...[...added].sort(orders[value]));
};

const chat = ({ scene, signal }: App): Choices => {
  const log = $(scene, '[data-log]'), answer = $<HTMLElement & { value: string }>(scene, '[data-answer]');
  const say = (content: Node | string) => {
    const line = document.createElement('p');
    line.className = 'property-chat__line property-chat__line--mine';
    line.append(content);
    log.append(line);
    line.scrollIntoView({ block: 'nearest' });
  };
  const send = () => { const text = answer.value.trim(); if (text) { say(text); answer.value = ''; } };
  scene.addEventListener('click', event => { if (pressed(event, '[data-send]')) send(); }, { signal });
  answer.addEventListener('keydown', event => { if (event.key === 'Enter') send(); }, { signal });
  return value => say($<HTMLTemplateElement>(scene, `template[data-sends="${value}"]`).content.cloneNode(true));
};

const files = ({ scene }: App): Choices => {
  const list = $(scene, 'm-list'), icons = new Map([...list.children].map(row => [row.getAttribute('value')!, row.getAttribute('leading-icon')!]));
  const copyOf = (row: Element) => {
    const name = row.getAttribute('value')!, copy = $<HTMLTemplateElement>(scene, 'template[data-row-of]').content.firstElementChild!.cloneNode(true) as Element, button = $(copy, 'm-icon-button');
    let title = `${name}, copy`;
    for (let count = 2; icons.has(title); count++) title = `${name}, copy ${count}`;
    for (const [attribute, value] of [['value', title], ['headline', title], ['supporting-text', 'Just now'], ['leading-icon', icons.get(name)!]] as const) copy.setAttribute(attribute, value);
    button.setAttribute('data-row', title);
    button.setAttribute('aria-label', `Options for ${title}`);
    icons.set(title, icons.get(name)!);
    return copy;
  };
  return (value, opener) => {
    const name = opener.dataset.row!, row = rowNamed(list, name);
    if (!row) return;
    if (value === 'star') row.setAttribute('leading-icon', row.getAttribute('leading-icon') === symbols.starsFill ? icons.get(name)! : symbols.starsFill);
    else if (value === 'duplicate') row.after(copyOf(row));
    else if (value === 'top') list.prepend(row);
    else { row.remove(); $(scene, '[data-none]').hidden = list.childElementCount > 0; }
  };
};

const APPS: Record<string, (app: App) => Choices> = { photo, songs, chat, files };

/** Runs the app of a figure; returns its undo. */
export const runMenuApp = (scene: HTMLElement): (() => void) => {
  const stop = new AbortController(), { signal } = stop, choose = APPS[scene.dataset.menuApp!]!({ scene, signal }), figure = $(scene, 'md3-catalog-menu-figure');
  let opener: HTMLElement | undefined;
  const open = (from: HTMLElement, first = false) => { opener = from; return !figure.dispatchEvent(new CustomEvent<MenuOpen>(MENU_OPEN, { cancelable: true, detail: { opener: from, first } })); };
  scene.addEventListener('click', event => { const button = pressed(event, '[data-opens]'); if (button) open(button); }, { signal });
  scene.addEventListener(MENU_CHOICE, event => { if (opener) choose((event as CustomEvent<string>).detail, opener); }, { signal });
  // The page opens with it: from the screen's button, or the first row's, once it is drawn and the menu is there.
  const start = () => {
    if (signal.aborted) return;
    const list = scene.querySelector('m-list'), from = scene.querySelector<HTMLElement>('[data-opens]:not([data-row])') ?? (list?.children[0] ? buttonOf(list.children[0]) : null);
    if (!from?.offsetWidth || !open(from, true)) requestAnimationFrame(start);
  };
  requestAnimationFrame(start);
  return () => stop.abort();
};
