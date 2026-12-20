// Toolbar playground scenes: each named action set wraps the live toolbar in a
// compact Material card matching its situation (video call, text formatting,
// browser, document editing, step navigation, email actions), while Default stays bare.
import createCard from 'material/components/card';
import { createDivider } from 'material/components/divider';
import createFab from 'material/components/fab';
import createList from 'material/components/list';
import createMenu from 'material/components/menu';
import createToolbar from 'material/components/toolbar';
import { components, type ComponentState } from '../../shared/components';
import { toolbarContent } from '../../shared/content/toolbar';
import { symbols } from '../../shared/icons';

type Destroyable = { destroy(): void };

const iconEl = (svg: string, small = false) => {
  const span = document.createElement('span');
  span.className = small ? 'nav-scene__icon nav-scene__icon--sm' : 'nav-scene__icon';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = svg;
  return span;
};

export function createToolbarScene(
  state: ComponentState,
  message: (text: string) => void,
): { element: HTMLElement; destroy: () => void } {
  const content = toolbarContent(state);
  const fab = content.fab ? createFab(content.fab) : null;
  const overflow = content.overflow;
  const control = createToolbar({
    ...components.toolbar.config(state),
    ...(fab ? { fab, fabPosition: content.fabPosition ?? 'end' } : {}),
    ...(overflow ? { overflow: opener => createMenu({ opener, ...(content.overflowPosition ? { position: content.overflowPosition } : {}), items: overflow }) } : {}),
  });
  const owned: Destroyable[] = [control];
  if (fab) owned.push(fab);
  const destroy = () => { for (let i = owned.length - 1; i >= 0; i--) owned[i]!.destroy(); };

  fab?.on('click', () => message(`${fab.element.getAttribute('aria-label')} clicked`));
  const clickListeners: ((label: string) => void)[] = [];
  control.bar.addEventListener('click', (event) => {
    const item = (event.target as Element).closest('[aria-label]');
    if (item && item !== control.bar) {
      const label = item.getAttribute('aria-label') ?? '';
      message(`${label} clicked`);
      for (const fn of clickListeners) fn(label);
    }
  });

  const actions = String(state.actions ?? 'default');
  if (actions === 'default') return { element: control.element, destroy };

  const card = createCard({ variant: 'outlined' });
  owned.push(card);
  card.element.classList.add('nav-scene', 'nav-scene--toolbar');

  if (actions === 'video-call') {
    const stage = createCard({ variant: 'filled' });
    owned.push(stage);
    stage.element.classList.add('nav-scene__call');
    const name = document.createElement('p');
    name.className = 'nav-scene__media-name';
    name.textContent = 'Maya Lin';
    const status = document.createElement('p');
    status.className = 'nav-scene__meta nav-scene__meta--center';
    status.textContent = '04:18 · Connected';
    stage.element.append(iconEl(symbols.videoCameraFront), name, status);

    const wrap = document.createElement('div');
    wrap.className = 'nav-scene__media-wrap';
    wrap.append(stage.element);

    const dock = document.createElement('div');
    dock.className = 'nav-scene__float';
    dock.append(control.element);
    card.element.append(wrap, dock);
    return { element: card.element, destroy };
  }

  if (actions === 'text-formatting') {
    const body = document.createElement('div');
    body.className = 'nav-scene__doc';
    const title = document.createElement('p');
    title.className = 'nav-scene__doc-title';
    title.textContent = 'Quarterly notes';
    const sample = document.createElement('p');
    sample.className = 'nav-scene__selection';
    sample.textContent = 'Adaptive color roles keep light and dark themes legible across surfaces.';
    sample.style.fontWeight = '600';
    let bold = true, italic = false, underline = false;
    clickListeners.push(label => {
      if (label === 'Bold') { bold = !bold; sample.style.fontWeight = bold ? '600' : '400'; }
      if (label === 'Italic') { italic = !italic; sample.style.fontStyle = italic ? 'italic' : 'normal'; }
      if (label === 'Underline') { underline = !underline; sample.style.textDecoration = underline ? 'underline' : 'none'; }
    });
    body.append(title, sample);

    const dock = document.createElement('div');
    dock.className = 'nav-scene__float';
    dock.append(control.element);
    card.element.append(body, dock);
    return { element: card.element, destroy };
  }

  if (actions === 'browser') {
    const address = document.createElement('div');
    address.className = 'nav-scene__address';
    const url = document.createElement('span');
    url.textContent = 'md3.io/components';
    address.append(iconEl(symbols.language, true), url);

    const divider = createDivider({});
    owned.push(divider);

    const page = document.createElement('div');
    page.className = 'nav-scene__doc';
    const heading = document.createElement('p');
    heading.className = 'nav-scene__doc-title';
    heading.textContent = 'Material Design 3';
    const copy = document.createElement('p');
    copy.className = 'nav-scene__doc-copy';
    copy.textContent = 'Expressive components in TypeScript for every web framework.';
    page.append(heading, copy);

    const dock = document.createElement('div');
    dock.className = 'nav-scene__float';
    dock.append(control.element);
    card.element.append(address, divider.element, page, dock);
    return { element: card.element, destroy };
  }

  if (actions === 'document-editing') {
    card.element.classList.add('nav-scene--vertical');
    const page = document.createElement('div');
    page.className = 'nav-scene__doc nav-scene__doc--pane';
    const heading = document.createElement('p');
    heading.className = 'nav-scene__doc-title';
    heading.textContent = 'Design brief';
    const p1 = document.createElement('p');
    p1.className = 'nav-scene__doc-copy';
    p1.textContent = 'Heading hierarchy and spacing tokens keep multi-pane layouts readable on wide screens.';
    const p2 = document.createElement('p');
    p2.className = 'nav-scene__doc-copy';
    p2.textContent = 'Use the rail beside the page to undo, insert links, or change text colour.';
    page.append(heading, p1, p2);

    const rail = document.createElement('div');
    rail.className = 'nav-scene__rail';
    rail.append(control.element);
    card.element.append(page, rail);
    return { element: card.element, destroy };
  }

  if (actions === 'step-navigation') {
    const body = document.createElement('div');
    body.className = 'nav-scene__doc';
    const step = document.createElement('p');
    step.className = 'nav-scene__step';
    step.textContent = 'Step 2 of 3';
    const heading = document.createElement('p');
    heading.className = 'nav-scene__doc-title';
    heading.textContent = 'Shipping method';
    body.append(step, heading);

    const list = createList({
      ariaLabel: 'Shipping options',
      items: [
        { id: 'standard', headline: 'Standard delivery', supportingText: '3–5 business days · Free', leading: { type: 'icon', content: symbols.schedule } },
      ],
    });
    const divider = createDivider({});
    owned.push(list, divider);

    const dock = document.createElement('div');
    dock.className = 'nav-scene__dock';
    dock.append(control.element);
    card.element.append(body, list.element, divider.element, dock);
    return { element: card.element, destroy };
  }

  // email-actions
  const email = document.createElement('div');
  email.className = 'nav-scene__doc';
  const subject = document.createElement('p');
  subject.className = 'nav-scene__doc-title';
  subject.textContent = 'Pre-sale concert tickets';
  const from = document.createElement('p');
  from.className = 'nav-scene__step';
  from.textContent = 'Maya Ortega · Today 9:14 AM';
  const text = document.createElement('p');
  text.className = 'nav-scene__doc-copy';
  text.textContent = 'I just saw there are a couple of good seats left for Friday night—want me to grab two?';
  email.append(subject, from, text);

  const divider = createDivider({});
  owned.push(divider);

  const dock = document.createElement('div');
  dock.className = 'nav-scene__dock';
  dock.append(control.element);
  card.element.append(email, divider.element, dock);
  return { element: card.element, destroy };
}
