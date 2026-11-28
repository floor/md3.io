import { createBase, pipe, withEvents, withLifecycle } from 'material/core/compose';
import { withAPI } from './api';
import { createPropertyBlockConfig, type PropertyBlockConfig } from './config';
import { withAdoptedElement, withCodeView, withFit, withFrameworkMenu, withMode, withOpenable, withTools } from './features';
import type { PropertyBlockComponent, PropertyBlockEvents } from './types';

/**
 * Creates a property block on its server-rendered markup (render.ts), following material's component pattern:
 * a pipe of features over createBase, the API last. Each feature is there only when the markup asks for it
 * (its icon button, its code view).
 *
 * @example
 * const block = createPropertyBlock({ element: document.querySelector('.property-stage--apart')! });
 * block.showCode(true);
 */
const createPropertyBlock = (config: PropertyBlockConfig): PropertyBlockComponent => {
  const base = createPropertyBlockConfig(config);
  return pipe(
    createBase,
    withEvents<PropertyBlockEvents>(),
    withAdoptedElement(base),
    withTools,
    withFit,
    withOpenable,
    withMode,
    withCodeView,
    withFrameworkMenu,
    withLifecycle(),
    withAPI,
  )(base) as PropertyBlockComponent;
};

export default createPropertyBlock;
