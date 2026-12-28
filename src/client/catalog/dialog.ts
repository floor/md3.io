// The dialog card: the real dialog, open in the card. A list of choices between dividers,
// Cancel, and OK once a choice is made. The Overview's figures are built from their code's options (component-properties.ts). A fresh one opens a moment after it closes, except in the Overview's
// glance, an alarm's settings: there it closes for real (the owner, 2026-11-28). OK writes the chosen sound into
// the Alarm sound row, Cancel leaves it, and the row opens the dialog again on that sound.
import 'material/elements/css/dialog';
import 'material/elements/css/button';
import 'material/elements/css/icon-button';
import { registerStyles } from 'material/elements';
import createDialog from 'material/components/dialog';
import createRadios from 'material/components/radios';
import { keepFocusInCard } from './card-focus';
import { DIALOG_CLOSED, runDeleteApp } from './dialog-app';
import { figure, surface } from './surface';
import { SETTLE_STYLES, surfaceKit } from '../playground/surface';
import { define as defineSwitch } from './switch';
import { define as defineRadios } from './radios';
import { define as defineTextField } from './text-field';
import { define as defineSelect } from './select';
import { define as defineFab } from './fab';

// Open in place rather than over the page: the dialog sits in the card, in the flow.
registerStyles({
  'catalog-dialog': '.catalog-dialog{display:flex;justify-content:center}'
    // A non-modal dialog sits on a fixed overlay with a scrim: here it is in the flow, clear.
    + '.catalog-dialog:not(.catalog-dialog--scene) .mtrl-dialog__overlay{position:static!important;inset:auto!important;background:none!important;overflow:visible!important;display:flex!important;justify-content:center;align-items:center;padding:0!important}'
    + '.catalog-dialog:not(.catalog-dialog--scene):not(.catalog-dialog--section) .mtrl-dialog{transform:none!important;translate:none!important;opacity:1!important;margin:0!important;width:300px}'
    // A property section's dialog opens and closes with material's transitions, in a block that keeps its height.
    + '.catalog-dialog--section .mtrl-dialog{margin:0!important}'
    + '.catalog-dialog--section{position:relative;align-items:center}'
    // The glance's dialog is a real one over its screen: its overlay is the screen's scrim, and it opens and
    // closes with material's own transitions.
    + '.catalog-dialog--scene{position:absolute;inset:0;display:block}'
    + '.catalog-dialog--scene .mtrl-dialog__overlay{position:absolute;padding:16px}'
    // Drawn smaller in the site's drawn phone; a device stage's screen is at its real size, and sets these to 1 and 0
    // (styles/device-stage.css), as the custom properties reach into this root.
    + '.catalog-dialog--scene .mtrl-dialog{width:280px;min-width:0;outline:none;zoom:var(--catalog-dialog-zoom,0.85)}'
    // In a wide window, material's small width, in the middle: material looks at the page's window, which may be a phone's.
    + '.catalog-dialog--wide .mtrl-dialog__overlay{align-items:center}.catalog-dialog--wide .mtrl-dialog{width:360px;margin:auto}'
    // The full-screen variant fills the whole screen, with no scrim: nothing is left to dim. Its container runs up
    // under the status bar, which the screen draws over it (styles/catalog.css), as M3's figures show.
    + '.catalog-dialog--scene .mtrl-dialog__overlay:has(.mtrl-dialog--fullscreen){padding:0;background:none}'
    + '.catalog-dialog--scene .mtrl-dialog--fullscreen{width:100%;height:100%;zoom:1;padding-top:var(--catalog-status-bar,33px);box-sizing:border-box}'
    + '.new-alarm{display:flex;flex-direction:column;gap:16px}.new-alarm>*{width:100%}'
    + '.catalog-dialog .mtrl-radios{padding-block:8px}.catalog-dialog m-radios{display:block;padding-block:8px}'
    // A property section's dialog takes material's own width for its size, out of a 760px block: small and
    // medium stop at their caps, full width spans it less its margins. M3 caps a basic dialog at 560dp, so material's
    // `large` is deprecated (https://m3.material.io/components/dialogs/specs, read 2026-12-05: "Maximum width 560dp").
    + '.catalog-dialog.catalog-dialog--sized{width:760px;max-width:100%}'
    + '.catalog-dialog.catalog-dialog--sized .mtrl-dialog--small{width:80%;max-width:360px}'
    // Medium is the default: its dialog has neither size class. The overlay spans the container so the widths resolve.
    + '.catalog-dialog.catalog-dialog--sized .mtrl-dialog__overlay{width:100%!important}'
    + '.catalog-dialog.catalog-dialog--sized .mtrl-dialog:not(.mtrl-dialog--small):not(.mtrl-dialog--fullwidth){width:90%;max-width:560px}',
});

const choices = [{ value: 'none', label: 'None' }, { value: 'bright', label: 'Bright' }, { value: 'chimes', label: 'Chimes' }, { value: 'waves', label: 'Waves' }];

/** Where a figure stands: a property section's block, or the glance's alarm screen; and its own code's options. */
interface DialogConfig { scene?: boolean; section?: boolean; options?: Record<string, unknown> }

const labelOf = (value: string | null) => choices.find(choice => choice.value === value)?.label ?? 'None';

const dialogSurface = (config: DialogConfig = {}, sized = false) => {
  const host = document.createElement('div');
  host.className = `catalog-dialog${sized ? ' catalog-dialog--sized' : ''}${config.scene ? ' catalog-dialog--scene' : ''}${config.section ? ' catalog-dialog--section' : ''}`;
  // A property section's dialog keeps the property block's contract (playground/surface.ts): it
  // announces when it opens and closes, and opens again when the block asks.
  const kit = surfaceKit(host);
  let closed = false;
  if (config.section) kit.onOpenRequest(() => { if (closed) open(); });
  let active = true;
  let timer = 0;
  let current: { destroy: () => void } | undefined;
  // The glance's alarm screen, its Alarm sound row and the sound it shows.
  let chosen: string | null = null;
  // The surface lives in its element's shadow root: the screen is around that element.
  const screen = () => {
    const root = host.getRootNode();
    return (root instanceof ShadowRoot ? root.host : host).closest<HTMLElement>('.property-dialog-screen');
  };
  // As under any modal dialog, the app behind it is out of reach while it is open.
  const behind = (away: boolean) => { for (const part of screen()?.children ?? []) if (!part.contains((host.getRootNode() as ShadowRoot).host ?? host)) (part as HTMLElement).inert = away; };
  const stop = new AbortController(), { signal } = stop;
  // Whether the press that closes it was in it, or had the focus in it: material gives the focus back before it says it
  // closed, and a click does not always focus its button.
  let within = false;
  const note = (event: Event) => { within = (event.type === 'click' && event.composedPath().includes(host)) || host.contains((host.getRootNode() as ShadowRoot).activeElement); };
  if (config.scene) for (const type of ['click', 'keydown']) window.addEventListener(type, note, { capture: true, signal });
  let wired = false;
  const wire = () => {
    const opener = screen()?.querySelector<HTMLElement>('[data-opens-dialog], [data-asks]');
    if (wired || !opener) return;
    wired = true;
    // Opened by a press, it takes the focus: material shows it some frames later, and until then nothing in it can have it.
    const reopen = () => {
      if (!screen()?.classList.contains('is-dialog-closed')) return;
      open();
      const dialog = host.querySelector<HTMLElement>('.mtrl-dialog');
      if (!dialog) return;
      dialog.tabIndex = -1;
      let frames = 30;
      const take = () => {
        const { activeElement } = document;
        if (!dialog.isConnected || (activeElement && activeElement !== document.body && !screen()?.contains(activeElement))) return;
        if (dialog.contains((host.getRootNode() as ShadowRoot).activeElement)) return;
        dialog.focus({ preventScroll: true });
        if (frames--) requestAnimationFrame(take);
      };
      take();
    };
    const list = opener.closest('m-list');
    if (!list) return opener.addEventListener('click', reopen, { signal });
    // A row of settings acts; it is not a choice that stays.
    list.addEventListener('activate', event => {
      (list as HTMLElement & { value: string | null }).value = null;
      if ((event as CustomEvent<{ value: string }>).detail?.value === opener.getAttribute('value')) reopen();
    }, { signal });
  };
  const open = () => {
    if (!active) return;
    current?.destroy();
    if (config.scene) {
      wire();
      screen()?.classList.remove('is-dialog-closed');
      behind(true);
      // The device's status bar takes a full-screen dialog's colour (styles/component-pages.css).
      if (config.options?.size === 'fullscreen') screen()?.classList.add('is-dialog-full');
    }
    closed = false;
    if (config.section) kit.announce(true);
    // The figure's options are its code's (the radios in its content too); the card, which has no code, has its own:
    // its OK waits for a choice.
    const own = config.options ?? { title: 'Alarm sound', size: 'small', divider: true, buttons: [{ text: 'Cancel', variant: 'text', closeDialog: true }, { text: 'OK', variant: 'text', closeDialog: true, attributes: { disabled: true } }] };
    const cardRadios = config.options ? undefined : createRadios({ name: 'alarm-sound', options: choices, direction: 'vertical' });
    const buttons = own.buttons as Record<string, unknown>[];
    let confirmed = false;
    const dialog = createDialog({
      // An app may name what it asks about.
      ...own, title: screen()?.dataset.dialogTitle ?? own.title, open: false,
      // Always open in the page, so keyboard users Tab on past it: no focus trap.
      modal: false, autofocus: false, trapFocus: false, closeOnOverlayClick: false, container: host,
      buttons: buttons.map((button, index) => index < buttons.length - 1 ? button : { ...button, onClick: () => {
        confirmed = true;
        if (!radios()) return;
        chosen = radios()?.value ?? null;
        if (config.scene) screen()?.querySelector('m-list-item[data-opens-dialog]')?.setAttribute('supporting-text', labelOf(chosen));
      } }),
    } as never);
    const radios = () => dialog.getContentElement()?.querySelector<HTMLElement & { value: string | null }>('m-radios');
    if (config.scene && chosen) radios()?.setAttribute('value', chosen);
    if (cardRadios) {
      dialog.getContentElement()?.append(cardRadios.element);
      cardRadios.element.addEventListener('change', () => dialog.getFooterElement()?.querySelector('button[disabled]')?.removeAttribute('disabled'));
    }
    dialog.on('close', () => {
      if (config.section) { closed = true; kit.announce(false); return; }
      if (!config.scene) { timer = window.setTimeout(open, 1500); return; }
      const shell = screen();
      const hadFocus = within || !!shell?.contains(document.activeElement);
      within = false;
      behind(false);
      shell?.classList.add('is-dialog-closed');
      shell?.classList.remove('is-dialog-full');
      // Focus goes back to what opened it, as a dialog returns it.
      const opener = hadFocus ? shell?.querySelector<HTMLElement>('[data-opens-dialog], [data-asks]') : undefined;
      (opener?.closest<HTMLElement>('m-list') ?? opener)?.focus({ preventScroll: true });
      shell?.dispatchEvent(new CustomEvent(DIALOG_CLOSED, { detail: confirmed }));
    });
    dialog.open();
    current = { destroy: () => { cardRadios?.destroy(); dialog.destroy(); } };
  };
  keepFocusInCard(host);
  const room = new ResizeObserver(() => host.classList.toggle('catalog-dialog--wide', !!config.scene && host.offsetWidth >= 600));
  room.observe(host);
  // The page loads with it open: the transitions are for what people do.
  const frame = requestAnimationFrame(() => kit.settle(open));
  return { element: host, destroy: () => { active = false; cancelAnimationFrame(frame); clearTimeout(timer); room.disconnect(); stop.abort(); behind(false); current?.destroy(); } };
};

const styles = ['progress', 'button', 'icon-button', 'divider', 'dialog', 'radios', 'text-field', 'select', 'catalog-dialog', SETTLE_STYLES];
export const define = (visual?: Element): void | (() => void) => {
  // The app under the dialog, on material's scaffold.
  if (visual?.querySelector('m-scaffold')) void import('./scaffold').then(scene => scene.define());
  if (visual?.querySelector('m-app-bar')) void import('./app-bar').then(scene => scene.define());
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  // The glance's alarm screen has a switch (Snooze); the dialog's content, radios.
  defineSwitch();
  defineRadios();
  // The full-screen variant: its screen's FAB, its fields.
  defineFab();
  defineTextField();
  defineSelect();
  surface('md3-catalog-dialog', styles, () => dialogSurface());
  figure('md3-catalog-dialog-figure', styles, (options, scene) => dialogSurface({ options, scene: scene.in === 'alarm', section: scene.in !== 'alarm' && scene.in !== 'marks' }, scene.sized === true));
  const picks = visual?.querySelector<HTMLElement>('[data-delete-app]');
  if (!picks) return;
  void import('./checkbox').then(scene => scene.define());
  void import('./icon-button').then(scene => scene.define(picks));
  return runDeleteApp(picks);
};
