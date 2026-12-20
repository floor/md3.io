import { defineAccordionList } from '../optional-addons/accordion-element';
import { accordionPresets, type AccordionColumn, type AccordionPreset, type AccordionRowConfig } from '../../shared/content/accordion';

type AccordionListHost = HTMLElement & {
  rows?: readonly AccordionRowConfig[];
  columns?: readonly AccordionColumn[];
  total?: false | Record<string, string | number>;
};

export const define = (visual: Element): void => {
  defineAccordionList();
  for (const host of visual.querySelectorAll<AccordionListHost>('m-accordion-list')) {
    const key = (host.dataset.accordionPreset ?? 'compact') as AccordionPreset;
    const preset = accordionPresets[key] ?? accordionPresets.compact;
    if (preset.columns) host.columns = preset.columns;
    if (preset.total) host.total = preset.total;
    if (preset.rows) host.rows = preset.rows;
  }
};
