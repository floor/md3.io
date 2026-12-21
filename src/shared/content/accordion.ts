import { choose, pick, section, toggle, type ComponentDefinition } from './types';

export type AccordionLayout = 'sections' | 'table';
export type AccordionVariant = 'plain' | 'surface' | 'surface-container';
export type AccordionDividers = 'full' | 'inset' | 'none';
export type AccordionChevron = 'start' | 'end';
export type AccordionDensity = 0 | -1 | -2 | -3;

export interface AccordionColumn {
  key: string;
  title: string;
  align?: 'start' | 'end';
  width?: string;
  sortable?: boolean;
}

export interface AccordionRowConfig {
  id: string;
  title?: string;
  supportingText?: string;
  badge?: string;
  expandable?: boolean;
  expanded?: boolean;
  disabled?: boolean;
  cells?: Record<string, string | number>;
  children?: readonly { id: string; cells: Record<string, string | number> }[];
  content?: string;
}

export interface AccordionConfig {
  rows?: readonly AccordionRowConfig[];
  layout?: AccordionLayout;
  columns?: readonly AccordionColumn[];
  total?: false | Record<string, string | number>;
  sort?: false | 'auto' | { key: string; direction?: 'ascending' | 'descending' };
  expandable?: 'all' | 'none';
  multiple?: boolean;
  density?: AccordionDensity;
  variant?: AccordionVariant;
  dividers?: AccordionDividers;
  chevron?: AccordionChevron;
  motion?: boolean;
  onOpen?: (detail: { id: string; expanded: boolean }) => void;
  onClose?: (detail: { id: string; expanded: boolean }) => void;
  onToggle?: (detail: { id: string; expanded: boolean }) => void;
  onSort?: (detail: { key: string; direction: 'ascending' | 'descending' }) => void;
}

const layouts = ['sections', 'table'] as const;
const variants = ['plain', 'surface', 'surface-container'] as const;
const dividers = ['full', 'inset', 'none'] as const;
const chevrons = ['end', 'start'] as const;
const densities = ['0', '-1', '-2', '-3'] as const;

export const ACCORDION_README_URL =
  'https://github.com/floor/material-addons/blob/9a47dd80e43e79d46268ca84adec6bbb232e7bf8/src/components/accordion/README.md';

export const accordionSectionRows: readonly AccordionRowConfig[] = [
  {
    id: 'schedule',
    title: 'Schedule',
    supportingText: 'Tuesday, 10:00–12:00',
    expanded: true,
    content: 'Doors open at 09:45. Bring a laptop for the working session.',
  },
  {
    id: 'venue',
    title: 'Venue',
    badge: 'Room 4',
    content: 'The workshop meets in the second-floor studio.',
  },
  {
    id: 'materials',
    title: 'Materials',
    supportingText: 'Provided on arrival',
    content: 'Printed guides, colour swatches and sample kits are ready at each table.',
  },
];

export const accordionCompactRows: readonly AccordionRowConfig[] = [
  {
    id: 'schedule',
    title: 'Schedule',
    supportingText: 'Tuesday, 10:00–12:00',
    expanded: true,
    content: 'Doors open at 09:45. Bring a laptop for the working session.',
  },
  {
    id: 'venue',
    title: 'Venue',
    badge: 'Room 4',
    content: 'The workshop meets in the second-floor studio.',
  },
];

export const accordionCardRows: readonly AccordionRowConfig[] = [
  {
    id: 'schedule',
    title: 'Schedule',
    supportingText: 'Tuesday, 10:00–12:00',
    content: 'Doors open at 09:45. Bring a laptop for the working session.',
  },
  {
    id: 'venue',
    title: 'Venue',
    badge: 'Room 4',
    content: 'The workshop meets in the second-floor studio.',
  },
];

export const accordionTableColumns: readonly AccordionColumn[] = [
  { key: 'category', title: 'Category', sortable: true },
  { key: 'items', title: 'Items', align: 'end', sortable: true },
  { key: 'budget', title: 'Budget', align: 'end', sortable: true },
];

export const accordionTableRows: readonly AccordionRowConfig[] = [
  {
    id: 'design',
    expanded: true,
    cells: { category: 'Design', items: 4, budget: '$12,400' },
    children: [
      { id: 'design-typography', cells: { category: 'Typography audit', items: 2, budget: '$4,200' } },
      { id: 'design-tokens', cells: { category: 'Component tokens', items: 2, budget: '$8,200' } },
    ],
  },
  {
    id: 'engineering',
    cells: { category: 'Engineering', items: 6, budget: '$18,600' },
    children: [
      { id: 'engineering-runtime', cells: { category: 'Core runtime', items: 4, budget: '$12,100' } },
      { id: 'engineering-accessibility', cells: { category: 'Accessibility tests', items: 2, budget: '$6,500' } },
    ],
  },
];

export const accordionTableTotal: Record<string, string | number> = {
  category: 'Total',
  items: 10,
  budget: '$31,000',
};

export type AccordionPreset = 'card' | 'sections' | 'compact' | 'table';

export const accordionPresets: Record<AccordionPreset, Pick<AccordionConfig, 'rows' | 'columns' | 'total'>> = {
  card: { rows: accordionCardRows },
  sections: { rows: accordionSectionRows },
  compact: { rows: accordionCompactRows },
  table: { rows: accordionTableRows, columns: accordionTableColumns, total: accordionTableTotal },
};

export const accordionComponent: ComponentDefinition<AccordionConfig> = {
  group: 'Add-ons',
  name: 'Accordion',
  factory: 'createAccordion',
  variable: 'accordion',
  description: 'Group related sections in a table-shaped disclosure list with Drawer reveal motion.',
  summary: 'Disclose grouped sections or table rows in place.',
  styles: ['drawer'],
  previewLayout: 'fill',
  controls: [
    ...section('Content', [
      choose('layout', 'Layout', layouts, 'sections'),
      toggle('multiple', 'Allow multiple open', false),
      toggle('sort', 'Sortable columns', false),
    ]),
    ...section('Appearance', [
      choose('variant', 'Variant', variants, 'surface'),
      choose('dividers', 'Dividers', dividers, 'full'),
      choose('chevron', 'Chevron', chevrons, 'end'),
      choose('density', 'Density', densities, '0'),
      toggle('motion', 'Motion', true),
    ]),
  ],
  scenarios: [
    {
      id: 'workshop-details',
      name: 'Workshop details',
      description: 'Group related event sections in a one-column disclosure table.',
      options: { layout: 'sections', variant: 'surface', dividers: 'full' },
      source: ACCORDION_README_URL,
    },
    {
      id: 'quarterly-budget',
      name: 'Quarterly budget',
      description: 'Compare grouped figures in a sortable table with sub-rows and a total row.',
      options: { layout: 'table', variant: 'surface-container', sort: true, multiple: true },
      source: ACCORDION_README_URL,
    },
  ],
  config: (state): AccordionConfig => {
    const layout = pick(state, 'layout', layouts, 'sections');
    const variant = pick(state, 'variant', variants, 'surface');
    const divider = pick(state, 'dividers', dividers, 'full');
    const chevron = pick(state, 'chevron', chevrons, 'end');
    const density = Number(pick(state, 'density', densities, '0')) as AccordionDensity;
    const multiple = state.multiple === true;
    const motion = state.motion !== false;
    const sort = layout === 'table' && state.sort === true ? 'auto' : false;
    return {
      rows: layout === 'table' ? accordionTableRows : accordionSectionRows,
      ...(layout !== 'sections' ? { layout } : {}),
      ...(layout === 'table' ? { columns: accordionTableColumns, total: accordionTableTotal } : {}),
      ...(sort ? { sort } : {}),
      ...(multiple ? { multiple } : {}),
      ...(density !== 0 ? { density } : {}),
      ...(variant !== 'surface' ? { variant } : {}),
      ...(divider !== 'full' ? { dividers: divider } : {}),
      ...(chevron !== 'end' ? { chevron } : {}),
      ...(!motion ? { motion: false } : {}),
    };
  },
};
