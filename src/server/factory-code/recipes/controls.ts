// What is pressed, typed in, chosen or shown: one element, its attributes its options.
import { code, isCode, type Value } from '../values';
import { attr, first, flag, has, icon, items, own, plain, unslotted, wordsOf, type Recipe } from './shared';

/** A scroll field's values: numbers as numbers. */
const number = (text: string) => text !== '' && !Number.isNaN(Number(text)) ? Number(text) : text;
const valuesOf = (raw: string): (string | number)[] => raw.trim().startsWith('[') ? JSON.parse(raw) as (string | number)[] : raw.split(',').map(part => number(part.trim()));

/** A group takes its fields as they are: a script's own array by its name. */
const asComponents = (fields: Value[]): Value => {
  const [only] = fields, array = fields.length === 1 && isCode(only!) ? /^(\w+)\.map\(\(\{ element \}\) => element\)$/.exec(only.code)?.[1] : undefined;
  return array ? code(array) : fields;
};

export const CONTROLS: Record<string, Recipe> = {
  'm-button': plain('createButton', 'text'),
  'm-icon-button': plain('createIconButton'),
  'm-fab': plain('createFab'),
  'm-extended-fab': plain('createExtendedFab', 'text'),
  'm-split-button': { factory: 'createSplitButton', make: (element, maker) => ({ options: { text: attr(element, 'label') ?? wordsOf({ ...element, children: element.children.filter(child => typeof child === 'string') }), ...own(element, maker, { label: '' }),
    items: items(element, 'm-menu-item', item => ({ id: attr(item, 'value') ?? wordsOf(item), text: wordsOf(item), ...icon(item, maker) })) } }) },
  'm-checkbox': { factory: 'createCheckbox', make: (element, maker) => ({ options: { label: wordsOf(element) || undefined, ...own(element, maker, { label: 'label' }) } }) },
  'm-switch': { factory: 'createSwitch', make: (element, maker) => ({ options: { label: wordsOf(element) || undefined, ...own(element, maker, { label: 'label' }) } }) },
  'm-radios': { factory: 'createRadios', make(element, maker) {
    const { ariaLabel, ...options } = own(element, maker);
    return { options: { ...first(options, 'name'), options: items(element, 'm-radio', item => ({ value: attr(item, 'value') ?? wordsOf(item), label: attr(item, 'label') ?? wordsOf(item), ...flag(item, 'disabled') })) },
      ...(ariaLabel ? { then: [["$.element.setAttribute('aria-label', #);", ariaLabel]] } : {}) };
  } },
  'm-slider': { factory: 'createSlider', make(element, maker) {
    return { options: first(own(element, maker, { 'aria-label': 'ariaLabel' }), 'label', 'ariaLabel') };
  } },
  'm-text-field': { factory: 'createTextField', make: (element, maker) => ({ options: first(own(element, maker), 'label', 'name') }) },
  'm-text-field-group': { factory: 'createTextFieldGroup', make: (element, maker) => ({ options: { ...own(element, maker), fields: asComponents(maker.placed(unslotted(element))) } }) },
  'm-select': { factory: 'createSelect', make: (element, maker) => ({ options: { ...first(own(element, maker), 'label'),
    options: items(element, 'm-select-option', item => ({ id: attr(item, 'value') ?? wordsOf(item), text: attr(item, 'label') ?? wordsOf(item), ...icon(item, maker), ...flag(item, 'disabled') })) } }) },
  'm-scroll-field': { factory: 'createScrollField', from: 'material/components/scroll-field', make(element, maker) {
    const { values, value, ...options } = own(element, maker);
    return { options: { ...first(options, 'label', 'ariaLabel'), values: valuesOf(String(values ?? '')), ...(value === undefined ? {} : { value: number(String(value)) }) } };
  } },
  'm-search': { factory: 'createSearch', make(element, maker) {
    const { avatar, avatarLabel, trailingIcon, trailingLabel, open, ...options } = own(element, maker, { 'no-clear-button': 'noClearButton' });
    const trailing = [...(trailingIcon ? [{ id: 'trailing-icon', type: 'icon', content: trailingIcon, ariaLabel: trailingLabel }] : []), ...(avatar ? [{ id: 'avatar', type: 'avatar', content: avatar, ariaLabel: avatarLabel, onClick: code('() => {}') }] : [])];
    return { options: { ...options, ...(open ? { initialState: 'view' } : {}), ...(trailing.length ? { trailingItems: trailing } : {}),
      suggestions: items(element, 'm-search-suggestion', item => ({ text: attr(item, 'label') ?? wordsOf(item), ...(attr(item, 'value') ? { value: attr(item, 'value') } : {}), ...icon(item, maker), group: attr(item, 'group') })) } };
  } },
  'm-datepicker': { factory: 'createDatePicker', make(element, maker) {
    const { value, ...options } = own(element, maker, { open: '' }), range = typeof value === 'string' && value.includes('/') ? value.split('/') : value;
    return { options: { ...options, ...(range ? { value: range } : {}) }, ...(has(element, 'open') ? { shown: ['open'] } : {}) };
  } },
  'm-timepicker': { factory: 'createTimePicker', make: (element, maker) => ({ options: own(element, maker, { open: '', required: '' }), ...(has(element, 'open') && !has(element, 'inline') ? { shown: ['open'] } : {}) }) },
  'm-badge': plain('createBadge', 'label'),
  'm-progress': { factory: 'createProgress', make: (element, maker) => ({ options: { ...own(element, maker, { 'hide-stop-indicator': '' }), ...(has(element, 'hide-stop-indicator') ? { showStopIndicator: false } : {}) } }) },
  'm-loading-indicator': plain('createLoadingIndicator'),
  'm-divider': plain('createDivider'),
};
