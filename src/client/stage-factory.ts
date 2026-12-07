// Scene-less factory reference for the raw element API trial, not the normal playground.
import createButton from 'material/components/button';
import createIconButton from 'material/components/icon-button';
import createSwitch from 'material/components/switch';
import createFab from 'material/components/fab';
import createExtendedFab from 'material/components/extended-fab';
import createProgress from 'material/components/progress';
import createLoadingIndicator from 'material/components/loading-indicator';
import { createDivider } from 'material/components/divider';
import createSlider from 'material/components/slider';
import { components, type ComponentState } from '../shared/components';
import { dividerFrame, type ElementStageSlug } from '../shared/stage-elements';

type Events = {
  clicked(): void;
  selected(value: boolean, label: string): void;
  sync(values: ComponentState): void;
  message(value: string): void;
};

export function createStageFactory(slug: ElementStageSlug, state: ComponentState, events: Events): { element: HTMLElement; destroy(): void } {
  switch (slug) {
    case 'button': {
      const control = createButton(components.button.config(state));
      control.on('click', events.clicked);
      control.on('change', ({ selected }) => events.selected(selected, 'Button'));
      return control;
    }
    case 'icon-button': {
      const control = createIconButton(components['icon-button'].config(state));
      control.on('click', events.clicked);
      control.on('change', ({ selected }) => events.selected(selected, 'Icon button'));
      return control;
    }
    case 'switch': {
      const control = createSwitch(components.switch.config(state));
      control.on('change', ({ checked }) => {
        events.sync({ checked });
        events.message(checked ? 'Switch on' : 'Switch off');
      });
      return control;
    }
    case 'fab': {
      const control = createFab(components.fab.config(state));
      if (state.lowered) control.lower();
      control.on('click', events.clicked);
      return control;
    }
    case 'extended-fab': {
      const control = createExtendedFab(components['extended-fab'].config(state));
      if (state.collapsed) control.collapse();
      if (state.lowered) control.lower();
      control.on('click', events.clicked);
      return control;
    }
    case 'progress': return createProgress(components.progress.config(state));
    case 'loading-indicator': return createLoadingIndicator(components['loading-indicator'].config(state));
    case 'divider': {
      const control = createDivider(components.divider.config(state));
      const frame = document.createElement('div');
      frame.style.cssText = dividerFrame(state.orientation);
      control.element.style.flex = '1';
      frame.append(control.element);
      return { element: frame, destroy: () => control.destroy() };
    }
    case 'slider': {
      const offset = state.variant === 'centered' ? 50 : 0;
      const control = createSlider(components.slider.config(state));
      if (state.orientation === 'vertical') control.element.style.height = '240px';
      control.on('input', () => {
        const value = control.getValue(), second = control.getSecondValue();
        events.sync({ value: String(value + offset), ...(second !== null ? { secondValue: String(second) } : {}) });
        events.message(second === null ? `Value: ${value}` : `Range: ${value}–${second}`);
      });
      return control;
    }
  }
}
