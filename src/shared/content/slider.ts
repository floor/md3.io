// The slider's playground content: its registry entry, moved from
// src/shared/components.ts.
import type { SliderConfig } from 'material/components/slider';
import { symbols } from '../icons';
import { type ComponentState, type Scenario, bool, choose, disabled, pick, range, section, string, text, toggle } from './types';

/**
 * The slider's scenarios, from m3.material.io (read 5 October 2026). Options name
 * playground controls only. Sliders select values along continuous or discrete tracks
 * across call volume, typographic font size scale, price budget ranges, and room climate controls.
 */
const sliderScenarios: readonly Scenario[] = [
  {
    id: 'baseline-volume', name: 'Baseline volume', source: 'https://m3.material.io/components/sliders/specs',
    // The discrete preview specified in https://github.com/floor/material/pull/1725.
    description: 'Adjusting volume in steps of ten with the Baseline variant.',
    options: { variant: 'baseline', label: 'Volume', value: '40', step: '10', ticks: true, showValue: true },
  },
  {
    id: 'call-volume', name: 'Call volume', source: 'https://m3.material.io/components/sliders/guidelines',
    description: 'Adjusting incoming call loudness with an inset track speaker icon that mutes at zero.',
    options: { scene: 'call-volume', label: 'Call volume', value: '40', size: 'M', insetIcon: true },
  },
  {
    id: 'font-size', name: 'Font size', source: 'https://m3.material.io/components/sliders/guidelines',
    description: 'Selecting readable body font size along discrete typographic scale increments.',
    options: { scene: 'font-size', label: 'Font size', value: '30', ticks: true, step: '10' },
  },
  {
    id: 'price-budget', name: 'Price budget', source: 'https://m3.material.io/components/sliders/guidelines',
    description: 'Defining minimum and maximum spending limits in a search filter.',
    options: { scene: 'price-budget', label: 'Price range', configuration: 'range', value: '20', secondValue: '80' },
  },
  {
    id: 'living-room-climate', name: 'Living room climate', source: 'https://m3.material.io/components/sliders/guidelines',
    description: 'Setting target thermostat temperature in a dedicated smart home climate screen.',
    options: { scene: 'living-room-climate', label: 'Living Room', size: 'XL', value: '72', step: '1', showValue: true },
  },
];

const sceneControl = {
  ...choose('scene', 'Scene', ['none', 'call-volume', 'font-size', 'price-budget', 'living-room-climate'], 'none', 'select'),
  labels: {
    none: 'Slider only',
    'call-volume': 'Call volume',
    'font-size': 'Font size',
    'price-budget': 'Price budget',
    'living-room-climate': 'Living room climate',
  },
};

export const sliderComponent = {
  group: 'Selection & input', name: 'Sliders', factory: 'createSlider', variable: 'slider',
  description: 'Choose a value or a range. Explore track sizes, steps, colors, and value indicators.',
  summary: 'Values and ranges along a track.', styles: ['slider'],
  previewStyles: ['card', 'button', 'icon-button', 'divider'],
  scenarios: sliderScenarios,
  controls: [
    ...section('Appearance', [
      { ...choose('variant', 'Variant', ['expressive', 'baseline'], 'expressive'), labels: { expressive: 'Expressive', baseline: 'Baseline' } },
      { ...choose('size', 'Size', ['XS', 'S', 'M', 'L', 'XL'], 'XS'), enabledWhen: 'sliderExpressive' },
      choose('orientation', 'Orientation', ['horizontal', 'vertical'], 'horizontal'),
      choose('color', 'Color', ['primary', 'secondary', 'tertiary', 'error'], 'primary', 'select'),
      toggle('ticks', 'Tick marks'),
      toggle('showValue', 'Value indicator', true),
    ]),
    ...section('Content', [sceneControl, text('label', 'Label', 'Volume'), { ...range('value', 'Value', '40'), stepFrom: 'step' }, { ...range('secondValue', 'Range end', '80'), enabledWhen: 'range', stepFrom: 'step' }, toggle('insetIcon', 'Inset icon', false, 'insetIconAllowed')]),
    ...section('Behavior', [choose('configuration', 'Configuration', ['standard', 'centered', 'range'], 'standard'), choose('step', 'Step', ['1', '5', '10'], '10'), disabled]),
  ],
  config: (state: ComponentState): SliderConfig => {
    const label = string(state, 'label');
    const name = string(state, 'name') || label.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'volume';
    return {
      ...(state.configuration === 'centered' ? { min: -50, max: 50, value: Number(state.value) - 50, centered: true } : { min: 0, max: 100, value: Number(state.value) }),
      ...(state.configuration === 'range' ? { secondValue: Number(state.secondValue) } : {}),
      variant: state.variant === 'baseline' ? 'baseline' : 'expressive',
      step: Number(state.step), range: state.configuration === 'range',
      ...(state.orientation === 'vertical' ? { orientation: 'vertical' as const } : {}),
      // The guidelines' example: volume, swapping to mute at the minimum.
      ...(state.insetIconAllowed && state.insetIcon ? { insetIcon: symbols.volumeUp, insetIconAtMin: symbols.volumeOff } : {}),
      ...(state.variant === 'baseline' ? {} : { size: pick(state, 'size', ['XS', 'S', 'M', 'L', 'XL'], 'XS') }),
      color: pick(state, 'color', ['primary', 'secondary', 'tertiary', 'error'], 'primary'),
      ticks: bool(state, 'ticks'), showValue: bool(state, 'showValue'), label, ariaLabel: label.trim() || 'Volume', disabled: bool(state, 'disabled'), name,
    };
  },
};
