import { createTransferList } from 'material-addons/components/transfer-list';

export function define(visual: Element): void | (() => void) {
  const host = visual.querySelector('[data-addon-example]');
  if (!host) return;
  const transfer = createTransferList({
    data: { source: [{ id: 'status', label: 'Status' }, { id: 'owner', label: 'Owner' }], target: [{ id: 'title', label: 'Title' }] },
    options: { sourceLabel: 'Available', targetLabel: 'Shown', height: 100 },
  });
  transfer.on('change', ({ source, target }) => transfer.setData({ source, target }));
  host.append(transfer.element);
  return () => transfer.destroy();
}
