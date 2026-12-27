// The side-sheet card: <m-side-sheet>.
import 'material/elements/css/side-sheet';
import 'material/elements/css/list';
import 'material/elements/css/card';
import 'material/elements/css/divider';
import { defineCard, defineDivider, defineList, defineSideSheet } from 'material/elements';
import { STAYS, staysCount, stayShown } from '../../shared/stays';
import { define as defineButtonCard } from './button';
import { define as defineCheckboxCard } from './checkbox';
import { glide } from './motion';

type Box = HTMLElement & { checked?: boolean };
// The stays app (src/server/sheet-screens.ts): its sheet's filters narrow the places as they are ticked.
const filterStays = (visual: Element): (() => void) | void => {
  const app = visual.querySelector<HTMLElement>('.property-app--stays');
  const filters = app?.querySelector<HTMLElement>('[data-stays-filters]');
  const count = app?.querySelector<HTMLElement>('[data-stays-count]');
  if (!app || !filters || !count) return;
  const list = app.querySelector<HTMLElement>('.property-stays__list');
  const left = app.querySelector<HTMLTemplateElement>('[data-stays-left]');
  const places = [...app.querySelectorAll<HTMLElement>('[data-stay]'), ...left ? [...document.importNode(left.content, true).children] as HTMLElement[] : []]
    .sort((a, b) => Number(a.dataset.stay) - Number(b.dataset.stay));
  const boxes = [...filters.querySelectorAll<Box>('m-checkbox')];
  const show = () => {
    const chosen = boxes.filter(box => box.checked).map(box => box.getAttribute('value')!);
    const fits = (place: HTMLElement) => stayShown(STAYS[Number(place.dataset.stay)]!, chosen);
    if (!list) glide(places, () => { for (const place of places) place.hidden = !fits(place); });
    // A list shows every row it holds, so it is given the ones that fit; a chosen row stays chosen while it is there.
    list?.replaceChildren(...places.filter(fits));
    const left = places.filter(fits).length;
    count.textContent = staysCount(left);
    if (showButton) showButton.textContent = left === 1 ? 'Show 1 place' : `Show ${left} places`;
  };
  const showButton = filters.querySelector<HTMLElement>('[data-stays-show]');
  const onShow = () => filters.closest('m-side-sheet')?.removeAttribute('open');
  showButton?.addEventListener('click', onShow);
  const clear = filters.querySelector<HTMLElement>('[data-stays-clear]');
  const onClear = () => { for (const box of boxes) box.checked = false; show(); };
  filters.addEventListener('change', show);
  clear?.addEventListener('click', onClear);
  return () => { filters.removeEventListener('change', show); clear?.removeEventListener('click', onClear); showButton?.removeEventListener('click', onShow); };
};

// The photo's caption, on its page as it is typed in its information.
const captionPhoto = (visual: Element): (() => void) | void => {
  const field = visual.querySelector<HTMLElement & { value?: string }>('[data-photo-info] m-text-field');
  const caption = visual.querySelector<HTMLElement>('[data-photo-caption]');
  if (!field || !caption) return;
  const write = () => { caption.textContent = field.value ?? ''; };
  field.addEventListener('input', write);
  return () => field.removeEventListener('input', write);
};

// The mail app's settings: each density shows less of a message; the times come and go.
const settleMail = (visual: Element): (() => void) | void => {
  const settings = visual.querySelector<HTMLElement>('[data-mail-settings]');
  const list = visual.querySelector<HTMLElement>('.property-mail__list');
  const density = settings?.querySelector<HTMLElement & { value?: string }>('m-radios');
  const times = settings?.querySelector<Box>('m-checkbox');
  if (!settings || !list || !density || !times) return;
  const all = ['leading-avatar', 'supporting-text', 'trailing-text'] as const;
  const mails = [...list.children].map(item => ({ item, has: all.map(name => item.getAttribute(name)!) }));
  const show = () => {
    const shown = [density.value === 'default', density.value !== 'compact', !!times.checked];
    for (const { item, has } of mails) all.forEach((name, index) => { if (shown[index]) item.setAttribute(name, has[index]!); else item.removeAttribute(name); });
    list.replaceChildren(...mails.map(mail => mail.item));
  };
  settings.addEventListener('change', show);
  return () => settings.removeEventListener('change', show);
};

// <m-side-sheet variant="modal"> opens in the browser's top layer, over the whole page. In a device's window the sheet is
// a standard one, dressed as material's modal: its own class has the corners, the color and the elevation, and no
// divider. The window's scrim lies under it (sheet-screens.ts), and takes the presses beside the sheet: a rule in the sheet's root, as the element clears
// its own inline style each time it opens.
let pressesPass: CSSStyleSheet | undefined;
const dressAsModal = (): void => {
  for (const sheet of document.querySelectorAll('.property-app--modal m-side-sheet')) {
    const root = sheet.shadowRoot?.querySelector<HTMLElement>('.mtrl-side-sheet--standard');
    if (!root) continue;
    root.classList.replace('mtrl-side-sheet--standard', 'mtrl-side-sheet--modal');
    if (!pressesPass) { pressesPass = new CSSStyleSheet(); pressesPass.replaceSync('.mtrl-side-sheet { pointer-events: none !important; }'); }
    sheet.shadowRoot!.adoptedStyleSheets.push(pressesPass);
  }
};

export const define = (visual?: Element): void | (() => void) => {
  // The app under the sheet, on material's scaffold with its bar.
  if (visual?.querySelector('m-scaffold')) void import('./scaffold').then(scene => scene.define());
  if (visual?.querySelector('m-app-bar')) void import('./app-bar').then(scene => scene.define());
  defineButtonCard();
  defineCheckboxCard();
  // The shop's lamps (component-properties.ts); the stays' places and their filters' divider.
  defineList();
  defineCard();
  defineDivider();
  defineSideSheet();
  void customElements.whenDefined('m-side-sheet').then(dressAsModal);
  if (!visual) return;
  // The photo's caption and the settings' choices, only where a sheet has them.
  if (visual.querySelector('m-text-field')) void import('./text-field').then(scene => scene.define());
  if (visual.querySelector('m-radios')) void import('./radios').then(scene => scene.define());
  const undo = [filterStays(visual), captionPhoto(visual), settleMail(visual)];
  return () => { for (const step of undo) step?.(); };
};
