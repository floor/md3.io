/**
 * @module CodeCopy
 *
 * The copy button of a block of code (the owner, 2026-11-28): material's standard icon button, which copies the
 * code and acknowledges for a moment with a check in the success colour, or a cross in the error colour. The
 * documentation's code blocks (site-content.ts) and the property blocks' code view (components/playground)
 * share it; its look is styles/content.css (.code-block__copy).
 */
import createIconButton from 'material/components/icon-button';
import { symbols } from '../../../shared/icons';
import { copyText } from '../../site';

export interface CodeCopyConfig {
  /** The text to copy, read at the moment of the click (the code shown then). */
  text: () => string;
  /** How long the acknowledgement stays (default 1600 ms). */
  acknowledge?: number;
  /** Classes besides code-block__copy. */
  class?: string;
  /** material's icon button size (default material's own). */
  size?: 'xs' | 's' | 'm' | 'l' | 'xl';
}

export interface CodeCopyComponent {
  element: HTMLButtonElement;
  destroy(): void;
}

export function createCodeCopy(config: CodeCopyConfig): CodeCopyComponent {
  const button = createIconButton({ icon: symbols.contentCopy, ariaLabel: 'Copy code', variant: 'standard', ...(config.size ? { size: config.size } : {}), class: ['code-block__copy', config.class].filter(Boolean).join(' ') });
  const element = button.element;
  let reset: ReturnType<typeof setTimeout> | undefined;
  const settle = () => {
    button.icon.setIcon(symbols.contentCopy);
    delete element.dataset.state;
    element.setAttribute('aria-label', 'Copy code');
  };
  const onClick = async () => {
    const ok = await copyText(config.text());
    button.icon.setIcon(ok ? symbols.check : symbols.close);
    element.dataset.state = ok ? 'copied' : 'failed';
    element.setAttribute('aria-label', ok ? 'Copied' : 'Copy failed');
    clearTimeout(reset);
    reset = setTimeout(settle, config.acknowledge ?? 1600);
  };
  element.addEventListener('click', onClick);
  return {
    element,
    destroy() { clearTimeout(reset); element.removeEventListener('click', onClick); button.destroy(); },
  };
}

export default createCodeCopy;
