// The tooltip card: the real plain and rich tooltips, shown in the card above the icon
// buttons they describe.
import 'material/elements/css/icon-button';
import 'material/elements/css/tooltip';
import { registerStyles } from 'material/elements';
import createIconButton from 'material/components/icon-button';
import createTooltip from 'material/components/tooltip';
import { symbols } from '../../shared/icons';
import { surface } from './surface';

// Shown, material puts a tooltip on <body>, fixed beside its target. Here each stays in the
// card, in the flow above its button, without the arrow.
registerStyles({
  'catalog-tooltips': '.catalog-tooltips{display:flex;align-items:flex-end;justify-content:center;gap:28px}'
    + '.catalog-tooltips__item{display:flex;flex-direction:column;align-items:center;gap:8px}'
    + '.catalog-tooltips .mtrl-tooltip{position:relative!important;inset:auto!important;transform:none!important;translate:none!important;margin:0!important;opacity:1!important;visibility:visible!important;pointer-events:auto}'
    + '.catalog-tooltips .mtrl-tooltip--plain{white-space:nowrap;max-width:none}'
    + '.catalog-tooltips .mtrl-tooltip--rich{width:200px;max-width:200px}'
    + '.catalog-tooltips .mtrl-tooltip__arrow{display:none}'
    + '.catalog-tooltips--scene{justify-content:flex-end;align-items:flex-start}.catalog-tooltips__row{display:flex;align-items:flex-start;gap:8px}'
    + '.catalog-tooltips--scene .mtrl-tooltip{opacity:0!important;visibility:visible!important;position:absolute!important;top:52px!important;left:50%!important;translate:-50% 0!important;white-space:nowrap;transition:opacity 150ms}'
    + '.catalog-tooltips--scene .mtrl-tooltip.mtrl-tooltip--visible{opacity:1!important}'
    + '.catalog-tooltips--caret .mtrl-tooltip__arrow{display:block}.catalog-tooltips--nocaret .catalog-tooltips__item{gap:4px}'
    + '.catalog-tooltips__cell{position:relative;display:flex;flex-direction:column;align-items:center}'
    + '.catalog-tooltips__account{width:48px;height:48px;padding:4px;border:0;border-radius:50%;background:none;cursor:pointer}'
    + '.catalog-tooltips__avatar{display:block;border-radius:50%;object-fit:cover}',
});

const items = [
  { icon: symbols.playlistAdd, label: 'Add to playlist', text: 'Add to playlist', variant: 'plain' },
  { icon: symbols.settings, label: 'Upload settings', text: 'Photos upload in full quality. Change it any time in Settings.', variant: 'rich' },
] as const;

// The Overview's figures (component-properties.ts): each real tooltip shown in place under or over its target.
type Figure = { variant: 'plain' | 'rich'; text: string; icon: string; label: string; scene?: boolean; caret?: boolean };
const FIGURES: Record<string, Figure> = {
  'variant-plain': { variant: 'plain', text: 'Add to playlist', icon: symbols.playlistAdd, label: 'Add to playlist' },
  'variant-rich': { variant: 'rich', text: 'Photos upload in full quality. Change it any time in Settings.', icon: symbols.settings, label: 'Upload settings' },
  'caret-off': { variant: 'plain', text: 'Add to playlist', icon: symbols.playlistAdd, label: 'Add to playlist', caret: false },
  'caret-on': { variant: 'plain', text: 'Add to playlist', icon: symbols.playlistAdd, label: 'Add to playlist', caret: true },
  glance: { variant: 'plain', text: 'Notifications', icon: symbols.notifications, label: 'Notifications', scene: true },
};
const figure = ({ variant, text, icon, label, scene, caret }: Figure) => () => {
  const host = document.createElement('div');
  host.className = scene ? 'catalog-tooltips catalog-tooltips--scene' : `catalog-tooltips${caret === undefined ? '' : caret ? ' catalog-tooltips--caret' : ' catalog-tooltips--nocaret'}`;
  const item = document.createElement('div');
  item.className = 'catalog-tooltips__item';
  const target = createIconButton({ icon, ariaLabel: label, variant: scene ? 'standard' : 'tonal' } as never);
  const tooltip = createTooltip({ text, variant, target: target.element, position: scene ? 'bottom' : 'top', showOnHover: !!scene, showOnFocus: !!scene, ...(caret === undefined ? {} : { caret }) });
  if (scene) {
    // As M3's figure: the screen's top corner, Settings, Notifications and the account, each named by its
    // own plain tooltip, shown on hover and keyboard focus; Notifications' shows at rest, as in the figure.
    const settings = createIconButton({ icon: symbols.settings, ariaLabel: 'Settings', variant: 'standard' } as never);
    const settingsTip = createTooltip({ text: 'Settings', variant: 'plain', target: settings.element, position: 'bottom' });
    const account = document.createElement('button');
    account.type = 'button';
    account.className = 'catalog-tooltips__account';
    account.setAttribute('aria-label', 'Your account');
    account.innerHTML = '<img src="https://picsum.photos/id/338/96/96" alt="" width="40" height="40" class="catalog-tooltips__avatar">';
    const accountTip = createTooltip({ text: 'Your account', variant: 'plain', target: account, position: 'bottom' });
    const row = document.createElement('div');
    row.className = 'catalog-tooltips__row';
    const slot = (button: HTMLElement, tip: { element: HTMLElement }) => { const cell = document.createElement('div'); cell.className = 'catalog-tooltips__item catalog-tooltips__cell'; cell.append(button, tip.element); return cell; };
    item.classList.add('catalog-tooltips__cell');
    item.append(target.element, tooltip.element);
    row.append(slot(settings.element, settingsTip), item, slot(account, accountTip));
    host.append(row);
    const tips = [settingsTip, tooltip, accountTip];
    // One at a time: a tooltip shown by the pointer or focus hides the resting one.
    const only = (shown: typeof tooltip) => () => { for (const tip of tips) if (tip !== shown) tip.hide(true); };
    for (const [button, tip] of [[settings.element, settingsTip], [target.element, tooltip], [account, accountTip]] as const) {
      button.addEventListener('pointerenter', only(tip));
      button.addEventListener('focusin', only(tip));
    }
    let active = true;
    const frame = requestAnimationFrame(() => { if (active) tooltip.show(true); });
    return { element: host, destroy: () => { active = false; cancelAnimationFrame(frame); for (const tip of tips) tip.destroy(); target.destroy(); settings.destroy(); } };
  }
  {
    item.append(tooltip.element, target.element);
    host.append(item);
  }
  let active = true;
  const frame = requestAnimationFrame(() => { if (!active) return; tooltip.show?.(); item.insertBefore(tooltip.element, scene ? null : target.element); });
  return { element: host, destroy: () => { active = false; cancelAnimationFrame(frame); tooltip.destroy(); target.destroy(); } };
};

export const define = (): void => {
  for (const [suffix, entry] of Object.entries(FIGURES)) surface(`md3-catalog-tooltip-${suffix}`, ['icon-button', 'tooltip', 'catalog-tooltips'], figure(entry));
  defineCard();
};
const defineCard = (): void => surface('md3-catalog-tooltip', ['icon-button', 'tooltip', 'catalog-tooltips'], () => {
  const host = document.createElement('div');
  host.className = 'catalog-tooltips';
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
