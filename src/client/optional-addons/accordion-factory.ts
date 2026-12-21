import type { AccordionConfig } from '../../shared/content/accordion';

export function createAccordion(_config: AccordionConfig): { element: HTMLElement; destroy: () => void } {
  throw new Error('material-addons accordion is not available in the installed package.');
}
