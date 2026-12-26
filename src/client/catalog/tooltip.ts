// The tooltip card: the real plain and rich tooltips, shown in the card above the icon
// buttons they describe.
import 'material/elements/css/button';
import 'material/elements/css/icon-button';
import 'material/elements/css/tooltip';
import { registerStyles } from 'material/elements';
import createIconButton from 'material/components/icon-button';
import createTooltip from 'material/components/tooltip';
import { symbols } from '../../shared/icons';
import { figure, surface } from './surface';
import { runTooltipApp } from './tooltip-app';
import { tooltipOver } from './tooltip-over';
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
    + '.catalog-tooltips--caret .mtrl-tooltip__arrow{display:block}.catalog-tooltips--nocaret .catalog-tooltips__item{gap:4px}'
    // Over an app (tooltip-over.ts): the whole screen, where only its actions take presses.
    + '.catalog-tooltip-over{position:absolute;inset:0;pointer-events:none}'
    + '.catalog-tooltip-over>.mtrl-tooltip{position:absolute;margin:0;transform:none!important;translate:none!important;opacity:1;visibility:visible;transition:opacity 150ms,visibility 0s}'
    + '.catalog-tooltip-over>.mtrl-tooltip--plain{white-space:nowrap}.catalog-tooltip-over>.mtrl-tooltip--rich{width:max-content;pointer-events:auto}'
    + '.catalog-tooltip-over.is-shut>.mtrl-tooltip{opacity:0;visibility:hidden;pointer-events:none;transition:opacity 150ms,visibility 0s 150ms}',
});

const items = [
  { icon: symbols.playlistAdd, label: 'Add to playlist', text: 'Add to playlist', variant: 'plain' },
  { icon: symbols.settings, label: 'Upload settings', text: 'Photos upload in full quality. Change it any time in Settings.', variant: 'rich' },
] as const;

// The Overview's figures (component-properties.ts), from their code's options: each real tooltip shown in place
// under or over its target.
interface TooltipOptions { target: Record<string, unknown>; text: string; variant?: 'plain' | 'rich'; position?: string; caret?: boolean }
const tooltipFigure = (options: TooltipOptions) => {
  const { target: targetOptions, caret } = options;
  const host = document.createElement('div');
  // Without its caret a tooltip is 4dp from its target, with it 8dp (docs/components/tooltip.md).
  host.className = `catalog-tooltips ${caret ? 'catalog-tooltips--caret' : 'catalog-tooltips--nocaret'}`;
  const item = document.createElement('div');
  item.className = 'catalog-tooltips__item';
  const target = createIconButton(targetOptions as never);
  const tooltip = createTooltip({ ...options, target: target.element, showOnHover: false, showOnFocus: false } as never);
  item.append(tooltip.element, target.element);
  host.append(item);
  let active = true;
  const frame = requestAnimationFrame(() => { if (!active) return; tooltip.show?.(); item.insertBefore(tooltip.element, target.element); });
  return { element: host, destroy: () => { active = false; cancelAnimationFrame(frame); tooltip.destroy(); target.destroy(); } };
};

export const define = (visual?: Element): void | (() => void) => {
  defineTooltipElement();
  figure('md3-catalog-tooltip-figure', ['button', 'icon-button', 'tooltip', 'catalog-tooltips'], (options, scene) => (scene.in === 'app' ? tooltipOver(options) : tooltipFigure(options as never)));
  defineCard();
  const app = visual?.querySelector<HTMLElement>('[data-tip-app]');
  if (app) return runTooltipApp(app);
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
