// The add-ons' Overview, as a component's (the owner, 2026-11-27): At a glance, then one section per
// property, its values side by side in one stage (component-properties.ts draws them). The values are
// material-addons' elements, server-rendered and upgraded by the catalog script (src/client/catalog/<slug>.ts).
// The sentences follow each add-on's document (docs/addons/<slug>.md) and its element's attributes
// (material-addons/dist/elements/<slug>.d.ts). Color picker and Form have no element: they keep their
// scenario Overview for now.
import { symbols } from '../shared/icons';
import { ACCORDION_README_URL } from '../shared/content/accordion';
import type { ExpressiveNote, PropertySection } from './component-properties';

const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
type Attributes = Record<string, string | number | boolean | undefined>;
const attributes = (attrs: Attributes) => Object.entries(attrs)
  .map(([name, value]) => value === true ? ` ${name}` : value === false || value === undefined ? '' : ` ${name}="${escape(String(value))}"`).join('');
const m = (name: string, attrs: Attributes = {}, content = '') => `<m-${name}${attributes(attrs)}>${content}</m-${name}>`;

// Avatar: Ada Lovelace, as the document's example.
const ada = (attrs: Attributes) => m('avatar', { variant: 'text', text: 'AL', label: 'Ada Lovelace', 'supporting-text': 'Editor', ...attrs });
const avatar: PropertySection[] = [
  { key: 'variant', title: 'Variant', text: 'A monogram from the first two characters of its text, an image, or an icon.',
    values: [
      { label: 'text', markup: ada({}) },
      { label: 'icon', markup: m('avatar', { variant: 'icon', label: 'Guest', 'supporting-text': 'Viewer' }, symbols.person) },
    ] },
  { key: 'size', title: 'Size', text: 'Small, medium and large draw a 24, 30 and 40 pixel shape.',
    values: ['small', 'medium', 'large'].map(size => ({ label: size, markup: ada({ size }) })) },
  { key: 'shape', title: 'Shape', text: 'Round, or square with rounded corners.',
    values: ['round', 'square'].map(shape => ({ label: shape, markup: ada({ shape, size: 'large' }) })) },
];

// Skeleton: the placeholder's three shapes and its two motions.
const skeleton: PropertySection[] = [
  { key: 'variant', title: 'Variant', text: 'Lines of text, a circle for an avatar, or a rectangle for a block.',
    values: [
      { label: 'text', markup: m('skeleton', { variant: 'text', lines: 3 }) },
      { label: 'circle', markup: m('skeleton', { variant: 'circle', size: 'large' }) },
      { label: 'rect', name: 'Rectangle', markup: m('skeleton', { variant: 'rect' }) },
    ] },
  { key: 'motion', title: 'Motion', text: 'A pulse, or a wave that crosses the placeholder.',
    values: ['pulse', 'wave'].map(motion => ({ label: motion, markup: m('skeleton', { variant: 'text', lines: 3, motion }) })), stack: true },
  { key: 'size', title: 'Size', text: 'The size scale matches the content\'s footprint.',
    values: ['small', 'medium', 'large'].map(size => ({ label: size, markup: m('skeleton', { variant: 'circle', size }) })) },
];

// Expansion panel: Delivery details, as the document's example.
const delivery = (attrs: Attributes) => m('expansion-panel', { label: 'Delivery details', ...attrs }, '<p>Your order arrives in two to four business days.</p>');
const expansionPanel: PropertySection[] = [
  { key: 'state', title: 'State', text: 'Closed, open, or disabled: the header is a button that opens and closes the body.',
    values: [
      { label: 'closed', markup: delivery({}) },
      { label: 'open', markup: delivery({ open: true }) },
      { label: 'disabled', markup: delivery({ disabled: true }) },
    ], stack: true },
  { key: 'variant', title: 'Variant', text: 'Outlined, elevated or filled.',
    values: ['outlined', 'elevated', 'filled'].map(variant => ({ label: variant, markup: delivery({ variant }) })), stack: true },
  { key: 'density', title: 'Density', text: 'Compact tightens the header.',
    values: ['default', 'compact'].map(density => ({ label: density, markup: delivery({ density }) })), stack: true },
];

// Autocomplete: a destination, as the document's example.
const cities = ['Athens', 'Lisbon', 'Rome'].map(city => m('autocomplete-option', { value: city.toLowerCase() }, city)).join('');
const autocomplete: PropertySection[] = [
  { key: 'variant', title: 'Variant', text: 'The field is a text field: filled or outlined.',
    values: ['filled', 'outlined'].map(variant => ({ label: variant, markup: m('autocomplete', { label: 'Destination', variant }, cities) })) },
  { key: 'supporting-text', title: 'Supporting text', text: 'A line under the field, as a text field has.',
    values: [{ label: 'supporting text', markup: m('autocomplete', { label: 'Destination', 'supporting-text': 'Type a city' }, cities) }], single: true },
];

// Stepper: an order pickup, as the document's example.
const pickup = (attrs: Attributes) => m('stepper', { value: 'store', 'aria-label': 'Order pickup', ...attrs },
  m('step', { value: 'store', label: 'Store' }, '<p>Choose a shop near you.</p>') + m('step', { value: 'time', label: 'Time' }, '<p>Select a collection time.</p>')
  + m('step', { value: 'pay', label: 'Payment' }, '<p>Pay now or at the shop.</p>'));
const stepper: PropertySection[] = [
  { key: 'orientation', title: 'Orientation', text: 'Horizontal headers act as tabs; vertical headers open their own panels, which suits narrower layouts.',
    values: ['horizontal', 'vertical'].map(orientation => ({ label: orientation, markup: pickup({ orientation }) })), stack: true },
  { key: 'label-placement', title: 'Label placement', text: 'In a horizontal stepper the label sits after its number or centred under it.',
    values: ['end', 'bottom'].map(placement => ({ label: placement, markup: pickup({ orientation: 'horizontal', 'label-placement': placement }) })), stack: true },
];

// Accordion: Workshop details and Quarterly budget, from the README at d86f28bc9.
const accordionStage = (attrs: Attributes, preset = 'compact') =>
  m('accordion-list', { 'data-accordion-preset': preset, ...attrs });
const accordion: PropertySection[] = [
  { key: 'layout', title: 'Layout', text: 'Sections renders a one-column disclosure table; table renders a CSS-grid table with columns, expandable sub-rows and an optional total row.',
    values: [
      { label: 'sections', markup: accordionStage({ layout: 'sections' }, 'sections') },
      { label: 'table', markup: accordionStage({ layout: 'table', sort: 'auto' }, 'table') },
    ], stack: true },
  { key: 'variant', title: 'Variant', text: 'Plain is transparent, surface uses the table surface, and surface-container wraps the list in a surface-container-low shell with an open panel on surface.',
    values: ['plain', 'surface', 'surface-container'].map(variant => ({ label: variant, markup: accordionStage({ variant }) })), stack: true },
  { key: 'dividers', title: 'Dividers', text: 'Full-width outline-variant dividers, 16 px logical-start inset dividers, or none.',
    values: ['full', 'inset', 'none'].map(dividers => ({ label: dividers, markup: accordionStage({ dividers }) })), stack: true },
  { key: 'density', title: 'Density', text: 'Material density steps 0 to -3 scale row height down 4 px per step to a 44 px floor.',
    values: ['0', '-1', '-2', '-3'].map(density => ({ label: density, markup: accordionStage({ density }) })), stack: true },
  { key: 'chevron', title: 'Chevron', text: 'The expand-more chevron sits at the trailing end by default, or at the logical start.',
    values: ['end', 'start'].map(chevron => ({ label: chevron, markup: accordionStage({ chevron }) })), stack: true },
];

export const ADDON_PROPERTIES: Partial<Record<string, PropertySection[]>> = {
  accordion, avatar, skeleton, 'expansion-panel': expansionPanel, autocomplete, stepper,
};

const team = [['AL', 'Ada Lovelace', 'Editor'], ['GH', 'Grace Hopper', 'Reviewer'], ['KJ', 'Katherine Johnson', 'Viewer']];
export const ADDON_NOTES: Partial<Record<string, ExpressiveNote>> = {
  accordion: {
    points: '<ul><li>Groups related sections in a table-shaped disclosure list with Drawer reveal motion.</li>'
      + '<li>Use Accordion for a cohesive set of sections or expandable table rows; use an Expansion panel for standalone panels, or a List when items navigate or select without disclosing panels.</li>'
      + `<li>Material Design 3 has no dedicated Accordion component, so this add-on makes no component-level conformance claim (<a href="${ACCORDION_README_URL}">README</a>).</li>`
      + '<li>Composes core Drawer motion, state layers, ripple and outline-variant dividers with general Material tokens.</li></ul>',
    stage: accordionStage({ variant: 'surface', dividers: 'full' }, 'sections'),
    caption: 'Workshop details: Schedule open with supporting text, Venue closed with a badge.',
  },
  avatar: {
    points: '<ul><li>Identifies a person with a monogram, an image or an icon.</li>'
      + '<li>A name and supporting text beside it when the avatar has to identify its subject on its own.</li>'
      + '<li>A link with <code>href</code>, or a button with <code>onClick</code>, with a target of at least 48 by 48 pixels.</li>'
      + '<li>Decorative when the surrounding content already names the person.</li></ul>',
    stage: `<div class="property-scene">${team.map(([text, label, role]) => m('avatar', { variant: 'text', text, label, 'supporting-text': role })).join('')}</div>`,
    caption: 'The people sharing a document, each named beside their avatar.',
  },
  skeleton: {
    points: '<ul><li>A placeholder in the shape of the content that is loading.</li>'
      + '<li>Lines for text, a circle for an avatar, a rectangle for a block.</li>'
      + '<li>A pulse or a wave shows that something is on its way.</li>'
      + '<li>It marks its region busy; replace it when the content is ready.</li></ul>',
    stage: `<div class="property-scene">${m('skeleton', { variant: 'circle', size: 'large', motion: 'wave' })}${m('skeleton', { variant: 'text', lines: 3, motion: 'wave' })}</div>`,
    caption: 'A profile loading: the avatar\'s circle, then its lines of text.',
  },
  'expansion-panel': {
    points: '<ul><li>A header that opens and closes a body of content.</li>'
      + '<li>The header is a button: Enter and Space open it, and focus stays on it.</li>'
      + '<li>Several panels make an accordion; <code>multiSelect</code> keeps more than one open.</li></ul>',
    stage: `<div class="property-scene">${delivery({ open: true })}${m('expansion-panel', { label: 'Returns' }, '<p>Return any item within 30 days.</p>')}</div>`,
    caption: 'An order\'s details: delivery open, returns closed.',
  },
  autocomplete: {
    points: '<ul><li>A text field that suggests options as people type.</li>'
      + '<li>Options are text, or text with a value and supporting text.</li>'
      + '<li><code>strict</code> keeps the field to a suggestion; without it, typed text is accepted.</li>'
      + '<li>Arrow keys move through the suggestions, Enter chooses, Escape dismisses.</li></ul>',
    stage: m('autocomplete', { label: 'Destination', 'supporting-text': 'Type a city' }, cities),
    caption: 'A destination field with three cities to choose from.',
  },
  stepper: {
    points: '<ul><li>A workflow in steps, each with a clear label and its own panel.</li>'
      + '<li><code>linear</code> keeps people to the order: each step done before the next.</li>'
      + '<li>Horizontal on wide screens, vertical on narrow ones; <code>auto</code> chooses.</li></ul>',
    stage: pickup({ 'label-placement': 'bottom' }),
    caption: 'An order pickup in three steps: store, time, payment.',
  },
};
