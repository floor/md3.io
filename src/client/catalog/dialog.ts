// The dialog card: the real dialog, open in the card. A list of choices between dividers,
// Cancel, and OK once a choice is made. A fresh one opens a moment after it closes, except in the Overview's
// glance, an alarm's settings: there it closes for real (the owner, 2026-11-28). OK writes the chosen sound into
// the Alarm sound row, Cancel leaves it, and the row opens the dialog again on that sound.
import 'material/elements/css/dialog';
import 'material/elements/css/button';
import 'material/elements/css/radios';
import { registerStyles } from 'material/elements';
import createDialog from 'material/components/dialog';
import createRadios from 'material/components/radios';
import { keepFocusInCard } from './card-focus';
import { surface } from './surface';
import { define as defineSwitch } from './switch';

// Open in place rather than over the page: the dialog sits in the card, in the flow.
registerStyles({
  'catalog-dialog': '.catalog-dialog{display:flex;justify-content:center}'
    // A non-modal dialog sits on a fixed overlay with a scrim: here it is in the flow, clear.
    + '.catalog-dialog:not(.catalog-dialog--scene) .mtrl-dialog__overlay{position:static!important;inset:auto!important;background:none!important;overflow:visible!important;display:flex!important;justify-content:center;align-items:center;padding:0!important}'
    + '.catalog-dialog:not(.catalog-dialog--scene):not(.catalog-dialog--section) .mtrl-dialog{transform:none!important;translate:none!important;opacity:1!important;margin:0!important;width:300px}'
    // A property section's dialog opens and closes with material's transitions, in a block that keeps its height.
    + '.catalog-dialog--section .mtrl-dialog{margin:0!important}'
    + '.catalog-dialog--section{position:relative;align-items:center}'
    // The first open, as the page loads, shows the dialog already open: the transitions are for what people do.
    + '.catalog-dialog--instant .mtrl-dialog,.catalog-dialog--instant .mtrl-dialog *,.catalog-dialog--instant .mtrl-dialog__overlay{transition:none!important;animation:none!important}'
    // The glance's dialog is a real one over its screen: its overlay is the screen's scrim, and it opens and
    // closes with material's own transitions.
    + '.catalog-dialog--scene{position:absolute;inset:0;display:block}'
    + '.catalog-dialog--scene .mtrl-dialog__overlay{position:absolute;padding:16px}'
    + '.catalog-dialog--scene .mtrl-dialog{width:280px;min-width:0;zoom:0.85}'
    + '.catalog-dialog .mtrl-radios{padding-block:8px}'
    // A property section's dialog keeps its own width (its size).
    // A property section's dialog takes material's own width for its size, out of a 600px container.
    + '.catalog-dialog.catalog-dialog--sized{width:600px}'
    + '.catalog-dialog.catalog-dialog--sized .mtrl-dialog--small{width:80%;max-width:360px}'
    // Medium is the default: its dialog has neither size class. The overlay spans the container so the widths resolve.
    + '.catalog-dialog.catalog-dialog--sized .mtrl-dialog__overlay{width:100%!important}'
    + '.catalog-dialog.catalog-dialog--sized .mtrl-dialog:not(.mtrl-dialog--small):not(.mtrl-dialog--large){width:90%;max-width:560px}'
    + '.catalog-dialog.catalog-dialog--sized .mtrl-dialog--large{width:95%;max-width:560px}',
});

const choices = [{ value: 'none', label: 'None' }, { value: 'bright', label: 'Bright' }, { value: 'chimes', label: 'Chimes' }, { value: 'waves', label: 'Waves' }];

interface DialogConfig { size?: string; divider?: boolean; scene?: boolean; section?: boolean }

const labelOf = (value: string | null) => choices.find(choice => choice.value === value)?.label ?? 'None';

const dialogSurface = (config: DialogConfig = {}, sized = false) => () => {
  const host = document.createElement('div');
  host.className = `catalog-dialog${sized ? ' catalog-dialog--sized' : ''}${config.scene ? ' catalog-dialog--scene' : ''}${config.section ? ' catalog-dialog--section' : ''}`;
  // A property section's block: closed, its dialog leaves its height; the block's alarm button (site-content.ts)
  // asks for it again with an md3-open event on this element.
  let closed = false;
  // The block's alarm button opens a closed dialog: while it is open, the button is off.
  const openButton = (disabled: boolean) => {
    const root = host.getRootNode();
    const button = (root instanceof ShadowRoot ? root.host : host).closest('.property-stage')?.querySelector<HTMLButtonElement>('.property-tool--open');
    if (!button) return;
    // Material's icon button reads its state from the attribute and from its class.
    button.disabled = disabled;
    button.classList.toggle('mtrl-icon-button--disabled', disabled);
  };
  if (config.section) {
    queueMicrotask(() => {
      const root = host.getRootNode();
      if (root instanceof ShadowRoot) root.host.addEventListener('md3-open', () => { if (closed) open(); });
    });
  }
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
  let wired = false;
  const wire = () => {
    const row = screen()?.querySelector<HTMLButtonElement>('.property-dialog-screen__open');
    if (wired || !row) return;
    wired = true;
    row.addEventListener('click', () => { if (screen()?.classList.contains('is-dialog-closed')) open(); });
  };
  const open = () => {
    if (!active) return;
    current?.destroy();
    if (config.scene) { wire(); screen()?.classList.remove('is-dialog-closed'); }
    closed = false;
    openButton(true);
    const dialog = createDialog({
      title: 'Alarm sound', ariaLabel: 'Alarm sound', size: (config.size ?? 'small') as never, divider: config.divider ?? true, closeButton: false,
      // Always open in the page, so keyboard users Tab on past it: no focus trap.
      modal: false, autofocus: false, trapFocus: false, closeOnOverlayClick: false, container: host,
      buttons: [{ text: 'Cancel', variant: 'text', closeDialog: true }, {
        text: 'OK', variant: 'text', closeDialog: true, attributes: chosen ? {} : { disabled: true },
        onClick: () => {
          chosen = radios.getValue();
          const shown = screen()?.querySelector('[data-alarm-sound]');
          if (config.scene && shown) shown.textContent = labelOf(chosen);
        },
      }],
    });
    const radios = createRadios({ name: 'alarm-sound', options: choices, direction: 'vertical' });
    if (config.scene && chosen) radios.setValue(chosen);
    dialog.getContentElement()?.append(radios.element);
    // OK is for a choice: it turns on once one is made.
    radios.element.addEventListener('change', () => {
      dialog.getFooterElement()?.querySelector('button[disabled]')?.removeAttribute('disabled');
    });
    dialog.on('close', () => {
      if (config.section) {
        // Keep the block's height while the dialog closes and once its overlay is gone.
        const root = host.getRootNode();
        const box = (root instanceof ShadowRoot ? root.host : host).closest<HTMLElement>('.property-stage') ?? host;
        box.style.minHeight = `${box.getBoundingClientRect().height}px`;
        closed = true;
        openButton(false);
        // Focus goes back to what opens it, as a dialog returns it.
        if (root instanceof ShadowRoot && root.activeElement) box.querySelector<HTMLElement>('.property-tool--open')?.focus({ preventScroll: true });
        return;
      }
      if (!config.scene) { timer = window.setTimeout(open, 1500); return; }
      const shell = screen();
      const hadFocus = !!shell && shell.contains(document.activeElement);
      shell?.classList.add('is-dialog-closed');
      // Focus goes back to what opened it, as a dialog returns it.
      if (hadFocus) shell?.querySelector<HTMLElement>('.property-dialog-screen__open')?.focus({ preventScroll: true });
    });
    dialog.open();
    current = { destroy: () => { radios.destroy(); dialog.destroy(); } };
  };
  keepFocusInCard(host);
  host.classList.add('catalog-dialog--instant');
  const frame = requestAnimationFrame(() => {
    open();
    // Two frames: the open state is painted before the transitions come back.
    requestAnimationFrame(() => requestAnimationFrame(() => host.classList.remove('catalog-dialog--instant')));
  });
  return { element: host, destroy: () => { active = false; cancelAnimationFrame(frame); clearTimeout(timer); current?.destroy(); } };
};

/** The Overview's property sections: `md3-catalog-dialog-<property>-<value>` (component-properties.ts). */
const DIALOG_PROPERTIES: Record<string, DialogConfig> = {
  'size-small': { size: 'small', section: true }, 'size-medium': { size: 'medium', section: true }, 'size-large': { size: 'large', section: true },
  'dividers-on': { divider: true, section: true }, 'dividers-off': { divider: false, section: true }, glance: { size: 'small', scene: true },
};
const styles = ['progress', 'button', 'divider', 'dialog', 'radios', 'catalog-dialog'];
export const define = (): void => {
  // The glance's alarm screen has a switch (Snooze).
  defineSwitch();
  surface('md3-catalog-dialog', styles, dialogSurface());
  for (const [suffix, config] of Object.entries(DIALOG_PROPERTIES)) surface(`md3-catalog-dialog-${suffix}`, styles, dialogSurface(config, suffix.startsWith('size')));
};
