import { createBase, pipe, withEvents, withLifecycle } from 'material/core/compose';
import { withAPI } from './api';
import { createPlaygroundConfig, type PlaygroundConfig } from './config';
import { withControls } from './controls';
import { withAdoptedElement, withBuilder, withCodeView, withFit, withFrameworkMenu, withMode, withOpenable, withOptions, withRenderer, withSettings, withTools } from './features';
import type { PlaygroundComponent, PlaygroundEvents } from './types';

/**
 * Creates a property block on its server-rendered markup (render.ts), following material's component pattern:
 * a pipe of features over createBase, the API last. Each feature is there only when the markup asks for it
 * (its icon button, its code view).
 *
 * @example
 * const block = createPlayground({ element: document.querySelector('.playground')! });
 * block.showCode(true);
 */
const createPlayground = (config: PlaygroundConfig): PlaygroundComponent => {
  const base = createPlaygroundConfig(config);
  return pipe(
    createBase,
    withEvents<PlaygroundEvents>(),
    withAdoptedElement(base),
    withTools(base),
    withFit,
    withOpenable(base),
    withOptions,
    withSettings,
    withControls(base),
    withMode(base),
    withCodeView(base),
    withBuilder,
    withFrameworkMenu(base),
    withRenderer,
    withLifecycle(),
    withAPI,
  )(base) as PlaygroundComponent;
};

export default createPlayground;
