// The tooltip card: the real plain and rich tooltips, shown in the card above the icon
// buttons they describe.
import 'material/elements/css/button';
import 'material/elements/css/icon-button';
import 'material/elements/css/tooltip';
import { registerStyles } from 'material/elements';
import createIconButton from 'material/components/icon-button';
import createTooltip from 'material/components/tooltip';
import { symbols } from '../../shared/icons';
import { localCatalogPicture } from './photo';
import { figure, surface } from './surface';
import { define as defineTooltipElement } from './openers/tooltip';

// Shown, material puts a tooltip on <body>, fixed beside its target. Here each stays in the
// card, in the flow above its button, without the arrow.
registerStyles({
  'catalog-tooltips': '.catalog-tooltips{display:flex;align-items:flex-end;justify-content:center;gap:28px}'
    + '.catalog-tooltips__item{display:flex;flex-direction:column;align-items:center;gap:8px}'
    + '.catalog-tooltips .mtrl-tooltip{position:relative!important;inset:auto!important;transform:none!important;translate:none!important;margin:0!important;opacity:1!important;visibility:visible!important;pointer-events:auto}'
    + '.catalog-tooltips .mtrl-tooltip--plain{white-space:nowrap;max-width:none}'
    // The overview card only: a page figure keeps the width material gives a rich tooltip (320px at most),
    // so its action row fits on one line.
    + '.catalog-tooltips--card .mtrl-tooltip--rich{width:200px;max-width:200px}'
    + '.catalog-tooltips .mtrl-tooltip__arrow{display:none}'
    + '.catalog-tooltips--scene{justify-content:flex-end;align-items:flex-start}.catalog-tooltips__row{display:flex;align-items:flex-start;gap:8px}'
    + '.catalog-tooltips--scene .mtrl-tooltip{opacity:0!important;visibility:visible!important;position:absolute!important;top:52px!important;left:50%!important;translate:-50% 0!important;white-space:nowrap;transition:opacity 150ms}'
    + '.catalog-tooltips--scene :is(.mtrl-tooltip.mtrl-tooltip--visible,.catalog-tooltips__cell--rest .mtrl-tooltip){opacity:1!important}'
    + '.catalog-tooltips--caret .mtrl-tooltip__arrow{display:block}.catalog-tooltips--nocaret .catalog-tooltips__item{gap:4px}'
    // A 48dp target each, so the icons and the avatar share one centre line.
    + '.catalog-tooltips__cell{position:relative;height:48px;display:flex;flex-direction:column;align-items:center;justify-content:center}'
    + '.catalog-tooltips__account{width:48px;height:48px;padding:4px;border:0;border-radius:50%;background:none;cursor:pointer}'
    + '.catalog-tooltips__avatar{display:block;border-radius:50%;object-fit:cover}',
});

const items = [
  { icon: symbols.playlistAdd, label: 'Add to playlist', text: 'Add to playlist', variant: 'plain' },
  { icon: symbols.settings, label: 'Upload settings', text: 'Photos upload in full quality. Change it any time in Settings.', variant: 'rich' },
] as const;

// The Overview's figures (component-properties.ts), from their code's options: each real tooltip shown in place
// under or over its target; in the scene, at a screen's top corner, shown by the pointer and keyboard focus.
interface TooltipOptions { target: Record<string, unknown>; text: string; variant?: 'plain' | 'rich'; position?: string; caret?: boolean }
const tooltipFigure = (options: TooltipOptions, scene: boolean) => {
  const { target: targetOptions, caret } = options;
  const host = document.createElement('div');
  // Without its caret a tooltip is 4dp from its target, with it 8dp (docs/components/tooltip.md).
  host.className = scene ? 'catalog-tooltips catalog-tooltips--scene' : `catalog-tooltips ${caret ? 'catalog-tooltips--caret' : 'catalog-tooltips--nocaret'}`;
  const item = document.createElement('div');
  item.className = 'catalog-tooltips__item';
  const target = createIconButton(targetOptions as never);
  const tooltip = createTooltip({ ...options, target: target.element, showOnHover: scene, showOnFocus: scene } as never);
  if (scene) {
    // As M3's figure: the screen's top corner, Settings, Notifications and the account, each named by its
    // own plain tooltip, shown on hover and keyboard focus; Notifications' shows at rest, as in the figure. The
    // figure holds it: material keeps one tooltip open in a page, so the page's other figures would close it.
    const settings = createIconButton({ icon: symbols.settings, ariaLabel: 'Settings', variant: 'standard' } as never);
    const settingsTip = createTooltip({ text: 'Settings', variant: 'plain', target: settings.element, position: 'bottom' });
    const account = document.createElement('button');
    account.type = 'button';
    account.className = 'catalog-tooltips__account';
    account.setAttribute('aria-label', 'Your account');
    account.innerHTML = localCatalogPicture('https://picsum.photos/id/338/96/96', { width: 40, height: 40, alt: '', className: 'catalog-tooltips__avatar' });
    const accountTip = createTooltip({ text: 'Your account', variant: 'plain', target: account, position: 'bottom' });
    const row = document.createElement('div');
    row.className = 'catalog-tooltips__row';
    const slot = (button: HTMLElement, tip: { element: HTMLElement }) => { const cell = document.createElement('div'); cell.className = 'catalog-tooltips__item catalog-tooltips__cell'; cell.append(button, tip.element); return cell; };
    item.classList.add('catalog-tooltips__cell', 'catalog-tooltips__cell--rest');
    item.append(target.element, tooltip.element);
    row.append(slot(settings.element, settingsTip), item, slot(account, accountTip));
    host.append(row);
    const tips = [settingsTip, tooltip, accountTip];
    // One at a time: a tooltip shown by the pointer or focus hides the resting one.
    const only = (shown: typeof tooltip) => () => {
      if (shown !== tooltip) item.classList.remove('catalog-tooltips__cell--rest');
      for (const tip of tips) if (tip !== shown) tip.hide(true);
    };
    for (const [button, tip] of [[settings.element, settingsTip], [target.element, tooltip], [account, accountTip]] as const) {
      button.addEventListener('pointerenter', only(tip));
      button.addEventListener('focusin', only(tip));
    }
    return { element: host, destroy: () => { for (const tip of tips) tip.destroy(); target.destroy(); settings.destroy(); } };
  }
  {
    item.append(tooltip.element, target.element);
    host.append(item);
  }
  let active = true;
  const frame = requestAnimationFrame(() => { if (!active) return; tooltip.show?.(); item.insertBefore(tooltip.element, target.element); });
  return { element: host, destroy: () => { active = false; cancelAnimationFrame(frame); tooltip.destroy(); target.destroy(); } };
};

export const define = (): void => {
  defineTooltipElement();
  figure('md3-catalog-tooltip-figure', ['button', 'icon-button', 'tooltip', 'catalog-tooltips'], (options, scene) => tooltipFigure(options as never, scene.in === 'corner'));
  defineCard();
};
const defineCard = (): void => surface('md3-catalog-tooltip', ['button', 'icon-button', 'tooltip', 'catalog-tooltips'], () => {
  const host = document.createElement('div');
  host.className = 'catalog-tooltips catalog-tooltips--card';
  const parts = items.map(({ icon, label, text, variant }) => {
    const item = document.createElement('div');
    item.className = 'catalog-tooltips__item';
    const target = createIconButton({ icon, ariaLabel: label, variant: 'tonal' });
    const tooltip = createTooltip({ text, variant, target: target.element, position: 'top', showOnHover: false, showOnFocus: false });
    item.append(tooltip.element, target.element);
    host.append(item);
    return { tooltip, target };
  });
  // Once in the page: shown at once, and kept in the card.
  // Cancelled if the card goes first: a tooltip shown after its destroy would leave its
  // window listeners behind.
  const frame = requestAnimationFrame(() => {
    for (const { tooltip } of parts) {
      tooltip.show(true);
      tooltip.element.style.cssText = '';
    }
  });
  return { element: host, destroy: () => { cancelAnimationFrame(frame); for (const { tooltip, target } of parts) { tooltip.destroy(); target.destroy(); } } };
});
