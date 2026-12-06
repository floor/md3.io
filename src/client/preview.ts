import './carousel-engine';
import { applyTheme } from './theme-sheets';
import { createAvatar } from 'material-addons/components/avatar';
import { createAutocomplete } from 'material-addons/components/autocomplete';
import { createColorPicker } from 'material-addons';
import { createExpansionPanel } from 'material-addons/components/expansion-panel';
import { createSkeleton } from 'material-addons/components/skeleton';
import { wireStepperDemo } from '../shared/content/stepper-demo-runtime';
import 'material/elements/css/button';
import { defineButton } from 'material/elements';
import { createStepper } from 'material-addons/components/stepper';
import { createFormPreview } from './form-preview';
import createBadge from 'material/components/badge';
import createProgress from 'material/components/progress';
import createLoadingIndicator from 'material/components/loading-indicator';
import createSnackbar from 'material/components/snackbar';
import createTooltip from 'material/components/tooltip';
import createCard from 'material/components/card';
import type { CardConfig } from 'material/components/card';
import createList from 'material/components/list';
import createCarousel from 'material/components/carousel';
import { createCarouselRemote } from './carousel-remote';
import { createDivider } from 'material/components/divider';
import createDialog from 'material/components/dialog';
import createBottomSheet from 'material/components/bottom-sheet';
import createSideSheet from 'material/components/side-sheet';
import createNavigationRail from 'material/components/navigation-rail';
import createNavigationBar from 'material/components/navigation-bar';
import { createNavigationDrawer } from 'material/components/drawer';
import createTabs from 'material/components/tabs';
import createMenu from 'material/components/menu';
import { createAppBar } from 'material/components/top-app-bar';
import createToolbar from 'material/components/toolbar';
import createSwitch from 'material/components/switch';
import createRadios from 'material/components/radios';
import createSlider from 'material/components/slider';
import createTextField from 'material/components/text-field';
import createSelect from 'material/components/select';
import createSearch from 'material/components/search';
import createDatePicker from 'material/components/datepicker';
import createTimePicker from 'material/components/timepicker';
import { createChips, type ChipComponent } from 'material/components/chips';
import createCheckbox from 'material/components/checkbox';
import 'material/elements/css/button';
import 'material/elements/css/checkbox';
import 'material/elements/css/chips';
import 'material/elements/css/divider';
import 'material/elements/css/icon-button';
import 'material/elements/css/list';
import 'material/elements/css/progress';
import 'material/elements/css/radios';
import 'material/elements/css/slider';
import { defineCheckbox, defineChips, defineDivider, defineIconButton, defineList, defineProgress, defineRadios, defineSlider } from 'material/elements';
import createButton from 'material/components/button';
import createIconButton from 'material/components/icon-button';
import createButtonGroup from 'material/components/button-group';
import createSplitButton from 'material/components/split-button';
import 'material/elements/css/card';
import { defineCard } from 'material/elements';
import createSegmentedButton from 'material/components/segmented-button';
import createFab from 'material/components/fab';
import createFabMenu from 'material/components/fab-menu';
import createExtendedFab from 'material/components/extended-fab';
import { componentIcons, components, initialComponentState, isComponent, normalizeComponentState, type ComponentState } from '../shared/components';
import { checkboxChildChecked, checkboxChildren, currentCheckboxChildren } from '../shared/content/checkbox';
import { radioAriaLabel } from '../shared/content/radios';
import { trailingBehaviour } from '../shared/content/text-field';
import { toolbarContent } from '../shared/content/toolbar';
import { appBarContent } from '../shared/content/app-bar';
import { railHeaderForm } from '../shared/content/navigation-rail';
import { tabsAriaLabel } from '../shared/content/tabs';
import { menuSelectedId } from '../shared/content/menu';
import { artElement, landscape } from '../shared/content/types';
import { tooltipTarget } from '../shared/content/tooltip';
import { symbols } from '../shared/icons';

// Sheet content is markup. Defining the elements here lets the material components in
// that markup upgrade on the stage, the same tags the code tabs write.
defineCheckbox();
defineRadios();
defineButton();
defineIconButton();
defineChips();
defineList();
defineDivider();
defineSlider();
defineProgress();

const componentSlug = document.documentElement.dataset.component!;
if (!isComponent(componentSlug)) throw new Error('Unknown component');
const slug = componentSlug;
let component: { element: HTMLElement; destroy: () => void } | undefined;
let current: ComponentState | undefined;
let clicks = 0;
let disposing = false;
let generation = 0;
const stage = document.querySelector<HTMLElement>('#stage')!;

const post = (data: Record<string, unknown>) => { if (!disposing) parent.postMessage(data, location.origin); };
const clicked = () => post({ type: 'md3:click', count: ++clicks });
const report = (value: string) => post({ type: 'md3:event', message: value });

const syncValues = (values: ComponentState) => {
  if (disposing) return;
  if (current) Object.assign(current, values);
  post({ type: 'md3:values', values });
};
const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
function create(state: ComponentState) {
  const instance = generation;
  const message = (value: string) => { if (instance === generation) report(value); };
  const sync = (values: ComponentState) => { if (instance === generation) syncValues(values); };
  switch (slug) {
    case 'autocomplete': return createAutocomplete({ ...components.autocomplete.config(state), onSelect: ({ text }) => message(`Selected ${text}`) });
    case 'avatar': return createAvatar(components.avatar.config(state));
    case 'colorpicker': return createColorPicker(components.colorpicker.config(state));
    case 'expansion-panel': return createExpansionPanel({ ...components['expansion-panel'].config(state), onChange: ({ open }) => message(open ? 'Panel expanded' : 'Panel collapsed') });
    case 'form': return createFormPreview(components.form.config(state), message);
    case 'skeleton': return createSkeleton(components.skeleton.config(state));
    case 'stepper': {
      const control = createStepper({ ...components.stepper.config(state), onChange: ({ value }) => message(`Step: ${value}`) });
      const dispose = wireStepperDemo(control.element, control);
      return { element: control.element, destroy: () => { dispose(); control.destroy(); } };
    }
    case 'badge': {
      const host = document.createElement('div');
      const target = createIconButton({ icon: componentIcons.inbox, ariaLabel: 'Inbox', variant: 'tonal' });
      host.append(target.element);
      const control = createBadge({ ...components.badge.config(state), target: target.element });
      target.on('click', () => message('Inbox clicked'));
      return { element: host, destroy: () => { control.destroy(); target.destroy(); } };
    }
    case 'progress': return createProgress(components.progress.config(state));
    case 'loading-indicator': return createLoadingIndicator(components['loading-indicator'].config(state));
    case 'snackbar': {
      const control = createSnackbar(components.snackbar.config(state));
      const trigger = createButton({ text: 'Show snackbar', variant: 'tonal' });
      trigger.on('click', () => control.show());
      // An open the page performs at load is not a visitor's event, the same way the
      // menu's first open is not. It is not reported, and it does not write Visible
      // back (that write would mark the scenario custom). A later open still reports.
      let openedByPage = state.visible === true;
      control.on('open', () => {
        if (openedByPage) { openedByPage = false; return; }
        sync({ visible: true });
        message('Snackbar opened');
      });
      control.on('close', event => { sync({ visible: false }); message(`Snackbar closed: ${event.reason}`); });
      if (state.visible) control.show();
      return { element: trigger.element, destroy: () => { control.hide(); control.destroy(); trigger.destroy(); } };
    }
    case 'tooltip': {
      const described = tooltipTarget(state);
      const target = described.component === 'fab'
        ? createFab({ icon: described.icon, ariaLabel: described.ariaLabel })
        : createIconButton({ icon: described.icon, ariaLabel: described.ariaLabel, variant: described.variant ?? 'tonal' });
      // Positioning needs the target in the document before an initially visible tooltip is created.
      stage.append(target.element);
      const control = createTooltip({ ...components.tooltip.config(state), target: target.element });
      // Hover and focus show the tooltip. That is not a configuration change:
      // writing it back would check Visible, mark the scenario Custom, and
      // rewrite the code. The Visible control is the configuration.
      const observer = new MutationObserver(() => {
        message(control.isVisible() ? 'Tooltip shown' : 'Tooltip hidden');
      });
      observer.observe(control.element, { attributes: true, attributeFilter: ['aria-hidden'] });
      // `target` is a fab or an icon button. Each `on` is its own generic, so the
      // union is not callable; the click is registered on the concrete control.
      const clicked = () => message(`${described.ariaLabel} clicked`);
      if (described.component === 'fab') (target as ReturnType<typeof createFab>).on('click', clicked);
      else (target as ReturnType<typeof createIconButton>).on('click', clicked);
      return { element: target.element, destroy: () => { observer.disconnect(); control.destroy(); target.destroy(); } };
    }
    case 'card': {
      const config = components.card.config(state) as CardConfig & { media?: { markup?: string } & CardConfig['media'] };
      // Inline art: the library's media API takes an element, so the shared markup is resolved into one.
      if (config.media?.markup) config.media = { aspectRatio: config.media.aspectRatio, position: config.media.position, element: artElement(config.media.markup) };
      const control = createCard(config);
      control.element.addEventListener('click', event => {
        const button = (event.target as Element).closest('button');
        if (button) message(`${button.textContent?.trim()} clicked`);
        else if (state.clickable) message('Card clicked');
      });
      control.element.addEventListener('dragstart', () => message('Card drag started'));
      return control;
    }
    case 'list': {
      const control = createList(components.list.config(state));
      control.on('select', () => queueMicrotask(() => {
        const selected = control.getSelectedItemIds();
        sync(Object.fromEntries(['first', 'second', 'third', 'fourth', 'fifth'].map((key, index) => [key, selected.includes(String(index + 1))])));
        message(selected.length ? `Selected: ${control.getSelectedItems().map(item => item.headline).join(', ')}` : 'Selection cleared');
      }));
      const onAction = (event: MouseEvent) => {
        const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-list-action]') : null;
        if (target) message(`Saved: ${target.dataset.listAction}`);
      };
      control.element.addEventListener('click', onAction);
      return { element: control.element, destroy: () => { control.element.removeEventListener('click', onAction); control.destroy(); } };
    }
    case 'carousel': {
      const control = createCarousel(components.carousel.config(state));
      const count = control.slides.getCount();
      control.on('change', event => { sync({ initialSlide: String(event.value) }); message(`Slide ${event.value + 1} of ${count}`); });
      // The default keeps the remote under it, as on main; a named collection stands
      // as a page shows it — the copied code builds no remote, so the preview carries none.
      if (state.slidesDefault) {
        // The remote under the carousel goes with it: a new carousel gets a new remote.
        const remote = createCarouselRemote(control);
        const host = document.createElement('div');
        host.className = 'carousel-demo';
        host.append(control.element, remote.element);
        return { element: host, destroy: () => { remote.destroy(); control.destroy(); } };
      }
      return control;
    }
    case 'divider': {
      const control = createDivider(components.divider.config(state));
      const container = document.createElement('div');
      container.style.cssText = `display:flex;align-items:center;width:100%;max-width:400px;flex-direction:${state.orientation === 'vertical' ? 'column' : 'row'};${state.orientation === 'vertical' ? 'height:200px;' : ''}`;
      control.element.style.flex = '1';
      container.append(control.element);
      return { element: container, destroy: () => control.destroy() };
    }
    case 'dialog': {
      const control = createDialog(components.dialog.config(state));
      const trigger = createButton({ text: 'Open dialog', variant: 'tonal' });
      trigger.on('click', () => control.open());
      control.on('open', () => { sync({ open: true }); message('Dialog opened'); });
      control.on('close', () => { sync({ open: false }); message('Dialog closed'); });
      return { element: trigger.element, destroy: () => { control.destroy(); trigger.destroy(); } };
    }
    case 'bottom-sheet': {
      const control = createBottomSheet(components['bottom-sheet'].config(state));
      const trigger = createButton({ text: 'Open bottom sheet', variant: 'tonal' });
      trigger.on('click', () => control.expand());
      control.on('stateChange', event => { sync({ initialState: event.state }); message(`Bottom sheet ${event.state}`); });
      return { element: trigger.element, destroy: () => { control.destroy(); trigger.destroy(); } };
    }
    case 'side-sheet': {
      const control = createSideSheet(components['side-sheet'].config(state));
      const trigger = createButton({ text: 'Open side sheet', variant: 'tonal' });
      trigger.on('click', () => control.open());
      control.on('open', () => { sync({ open: true }); message('Side sheet opened'); });
      control.on('close', () => { sync({ open: false }); message('Side sheet closed'); });
      return { element: trigger.element, destroy: () => { control.destroy(); trigger.destroy(); } };
    }

    case 'navigation-rail': {
      // `expanded` is an argument: a later configure with the same values rebinds the
      // preview's state object and leaves this rail closed over the previous one.
      const buildHeader = (expanded: boolean) => {
        const form = railHeaderForm({ ...state, expanded });
        return form
          ? form.kind === 'extended'
            ? createExtendedFab({ icon: form.icon, text: form.text, ariaLabel: form.ariaLabel })
            : createFab({ icon: form.icon, ariaLabel: form.ariaLabel })
          : null;
      };
      let header = buildHeader(state.expanded === true);
      const control = createNavigationRail({ ...components['navigation-rail'].config(state), ...(header ? { header: header.element } : {}) });
      // The menu button keeps this rail. Swap only the FAB: a rebuild would throw away the switch it just started.
      const swapHeader = (expanded: boolean) => {
        const parent = header?.element.parentElement ?? null;
        header?.destroy();
        header = buildHeader(expanded);
        if (header && parent) parent.append(header.element);
      };
      const host = document.createElement('div');
      host.className = 'navigation-demo';
      host.append(control.element);
      // A rail with its own toggle is the stage: the opener is only there while nothing else expands it.
      const showsTrigger = state.layout === 'modal' || state.hideWhenCollapsed || !state.showToggle;
      const trigger = showsTrigger ? createButton({ text: 'Open navigation', variant: 'tonal' }) : null;
      if (trigger) {
        trigger.element.classList.add('navigation-trigger');
        trigger.on('click', () => control.expand());
        trigger.element.hidden = control.isExpanded();
        host.append(trigger.element);
      }
      control.on('select', event => { sync({ active: event.id }); message(`Selected: ${event.id}`); });
      control.on('expand', () => { sync({ expanded: true }); swapHeader(true); if (trigger) trigger.element.hidden = true; message('Navigation expanded'); });
      control.on('collapse', () => { sync({ expanded: false }); swapHeader(false); if (trigger) trigger.element.hidden = false; message('Navigation collapsed'); });
      return { element: host, destroy: () => { trigger?.destroy(); header?.destroy(); control.destroy(); } };
    }
    case 'navigation-bar': {
      const control = createNavigationBar(components['navigation-bar'].config(state));
      const host = document.createElement('div');
      host.className = 'navigation-demo navigation-demo--bar';
      host.append(control.element);
      control.on('select', event => { sync({ active: event.id }); message(`Selected: ${event.id}`); });
      return { element: host, destroy: () => control.destroy() };
    }
    case 'navigation-drawer': {
      const control = createNavigationDrawer(components['navigation-drawer'].config(state));
      const host = document.createElement('div');
      host.className = 'navigation-demo';
      host.dataset.position = String(state.position);
      host.append(control.element);
      // An open standard drawer is the stage: the opener is there while it is modal or closed.
      const showsTrigger = state.variant === 'modal' || !state.open;
      const trigger = showsTrigger ? createButton({ text: 'Open navigation drawer', variant: 'tonal' }) : null;
      if (trigger) {
        trigger.element.classList.add('navigation-trigger');
        trigger.element.hidden = control.isOpen();
        trigger.on('click', () => control.open());
        host.append(trigger.element);
      }
      control.on('select', (event: { id: string; label: string }) => { sync({ active: event.id }); message(`Selected: ${event.label}`); });
      control.on('open', () => { sync({ open: true }); if (trigger) trigger.element.hidden = true; message('Navigation drawer opened'); });
      control.on('close', () => { sync({ open: false }); if (trigger) trigger.element.hidden = false; message('Navigation drawer closed'); });
      return { element: host, destroy: () => { trigger?.destroy(); control.destroy(); } };
    }
    case 'tabs': {
      const control = createTabs(components.tabs.config(state));
      control.element.setAttribute('aria-label', tabsAriaLabel(state));
      control.on('change', (event: { value: string }) => { sync({ active: event.value }); message(`Selected: ${event.value}`); });
      return control;
    }
    case 'menu': {
      const trigger = createButton({ text: String(state.text), variant: 'tonal', ariaLabel: String(state.text).trim() || 'Open menu' });
      // `visible` only marks a menu that is already in the page. A named menu is opened
      // once its button is in the stage: open() inserts it. The first open is this one,
      // so it does not replace "Ready to try".
      // The stage centres its child, and an open menu hangs below the button
      // (`position` bottom-start). A centred opener leaves the last row on the
      // preview's bottom edge. Sit the opener at the top so that placement has the frame.
      const named = state.menuSet && state.menuSet !== 'default';
      if (named) trigger.element.style.alignSelf = 'flex-start';
      const control = createMenu({ ...components.menu.config(state), opener: trigger.element, ...(named ? { visible: false } : {}) });
      const selected = menuSelectedId(state);
      let opened = !named;
      control.on('open', () => { if (!opened) { opened = true; return; } message('Menu opened'); });
      control.on('close', () => message('Menu closed'));
      control.on('select', event => message(`Selected: ${event.item.text}`));
      if (named) setTimeout(() => {
        control.open();
        if (selected) control.setSelected(selected);
      }, 0);
      return { element: trigger.element, destroy: () => { control.destroy(); trigger.destroy(); } };
    }
    case 'app-bar': {
      const control = createAppBar(components['app-bar'].config(state));
      const content = appBarContent(state);
      const buttons = content.actions.map(config => createIconButton(config));
      buttons.forEach(button => { control.addTrailingElement(button.element); button.on('click', () => message(`${button.element.getAttribute('aria-label')} clicked`)); });
      const trailing = content.trailingButton ? createButton(content.trailingButton) : null;
      if (trailing) { control.addTrailingElement(trailing.element); trailing.on('click', () => message(`${content.trailingButton!.text} clicked`)); }
      if (content.leading) {
        const navigation = createIconButton(content.leading);
        navigation.on('click', () => message('Navigation clicked'));
        control.addLeadingElement(navigation.element);
        buttons.push(navigation);
      }
      control.setScrollState(content.scrolled === true);
      return { element: control.element, destroy: () => { buttons.forEach(button => button.destroy()); trailing?.destroy(); control.destroy(); } };
    }
    case 'toolbar': {
      const content = toolbarContent(state);
      const fab = content.fab ? createFab(content.fab) : null;
      const overflow = content.overflow;
      const control = createToolbar({
        ...components.toolbar.config(state),
        ...(fab ? { fab, fabPosition: content.fabPosition ?? 'end' } : {}),
        ...(overflow ? { overflow: opener => createMenu({ opener, ...(content.overflowPosition ? { position: content.overflowPosition } : {}), items: overflow }) } : {}),
      });
      fab?.on('click', () => message(`${fab.element.getAttribute('aria-label')} clicked`));
      control.bar.addEventListener('click', (event) => {
        const item = (event.target as Element).closest('[aria-label]');
        if (item && item !== control.bar) message(`${item.getAttribute('aria-label')} clicked`);
      });
      // The overflow menu's lifecycle is the toolbar's own: it destroys the menu it was given.
      return { element: control.element, destroy: () => { fab?.destroy(); control.destroy(); } };
    }

    case 'switch': {
      const control = createSwitch(components.switch.config(state));
      control.on('change', () => { sync({ checked: control.isChecked() }); message(control.isChecked() ? 'Switch on' : 'Switch off'); });
      return control;
    }
    case 'radios': {
      const control = createRadios(components.radios.config(state));
      control.element.setAttribute('aria-label', radioAriaLabel(state));
      control.on('change', () => { sync({ value: control.getValue() ?? '' }); message(`Selected: ${control.getSelected()?.label}`); });
      return control;
    }
    case 'chips': {
      const config = components.chips.config(state);
      // The trailing menu's handler lives here: the shared config is data.
      config.chips = config.chips?.map(chip => chip.trailingMenu ? { ...chip, onTrailingClick: (c: ChipComponent) => message(`Open the ${c.getLabel()} menu`) } : chip);
      const control = createChips(config);
      if (state.draggable) control.getChips().forEach(chip => { chip.element.draggable = true; });
      control.on('change', () => {
        const values = control.getSelectedValues();
        const selectedChips = values.length ? values.join(',') : '__none__';
        sync({ selectedChips });
        message(values.length ? `Selected: ${values.join(', ')}` : 'Selection cleared');
      });
      control.on('remove', event => {
        message(`Removed: ${event.chip.getLabel()}`);
      });
      return control;
    }
    case 'slider': {
      const control = createSlider(components.slider.config(state));
      // A vertical slider takes its length from its height.
      if (state.orientation === 'vertical') control.element.style.height = '240px';
      control.on('input', () => {
        const value = control.getValue();
        const second = control.getSecondValue();
        // The value control is 0-100; a centred slider is shifted onto -50..50.
        const offset = state.variant === 'centered' ? 50 : 0;
        sync({ value: String(value + offset), ...(second !== null ? { secondValue: String(second) } : {}) });
        message(second === null ? `Value: ${value}` : `Range: ${value}–${second}`);
      });
      return control;
    }
    case 'text-field': {
      const config = components['text-field'].config(state);
      const control = createTextField(config);
      if (!String(state.label).trim()) control.input.setAttribute('aria-label', 'Text field');
      control.input.addEventListener('input', () => { sync({ value: control.getValue() }); message('Text updated'); });
      // The trailing button's behaviour is shared and keyed by the icon choice
      // (`trailingBehaviour`); the label is only the accessible name, so typing one cannot
      // change what the button does. The label's presence is what makes the icon a button:
      // a clear button empties the field and shows while there is a value (m3.material.io
      // text field guidelines); a password button swaps the type, the icon and its own
      // label (text field accessibility).
      const behaviour = config.trailingIconLabel ? trailingBehaviour(state) : undefined;
      if (behaviour === 'clear') {
        // A component stylesheet sets `display: flex` on this element, which outranks the
        // `hidden` attribute; an inline display wins over both, and `''` hands the button
        // back to the component's own rule.
        const reflect = () => { if (control.trailingIcon) control.trailingIcon.style.display = control.getValue() ? '' : 'none'; };
        control.input.addEventListener('input', reflect);
        reflect();
        control.on('trailing', () => { control.setValue(''); reflect(); sync({ value: '' }); message('Text cleared'); });
      }
      if (behaviour === 'show-password') {
        control.on('trailing', () => {
          // A single-line field: the factory types the input as input-or-textarea.
          const input = control.input;
          if (!(input instanceof HTMLInputElement)) return;
          const shown = input.type === 'text';
          input.type = shown ? 'password' : 'text';
          control.setTrailingIcon(shown ? symbols.visibility : symbols.visibilityOff, shown ? 'Show password' : 'Hide password');
          message(shown ? 'Password hidden' : 'Password shown');
        });
      }
      return control;
    }
    case 'select': {
      const control = createSelect(components.select.config(state));
      if (!String(state.label).trim()) control.textField.input.setAttribute('aria-label', 'Select an option');
      control.on('change', () => { sync({ value: control.getValue() || '' }); message(`Selected: ${control.getText()}`); });
      return control;
    }
    case 'search': {
      const control = createSearch(components.search.config(state));
      control.on('input', () => sync({ value: control.getValue() }));
      control.on('clear', () => { sync({ value: '' }); message('Search cleared'); });
      control.on('expand', () => { sync({ initialState: 'view' }); message('Search expanded'); });
      control.on('collapse', () => { sync({ initialState: 'bar' }); message('Search collapsed'); });
      control.on('suggestionSelect', () => { sync({ value: control.getValue() }); message(`Selected: ${control.getValue()}`); });
      control.on('submit', () => message(`Search: ${control.getValue()}`));
      return control;
    }
    case 'datepicker': {
      const control = createDatePicker(components.datepicker.config(state));
      control.on('change', () => {
        const value = control.getValue();
        sync(value ? Array.isArray(value) ? { value: dateValue(value[0]), endDate: dateValue(value[1]) } : { value: dateValue(value), ...(state.range ? { endDate: '' } : {}) } : { value: '', endDate: '' });
        message(value ? `Selected: ${control.getFormattedValue()}` : 'Selection cleared');
      });
      // The first open is the scenario's own, like a named menu: it does not
      // replace "Ready to try". A later open, after a close, still reports.
      let announced = state.dateOpen !== true;
      control.on('open', () => { if (!announced) { announced = true; return; } message('Calendar opened'); });
      control.on('close', () => message('Calendar closed'));
      // After render appends the field: a modal dialog opens only once it is connected.
      if (state.dateOpen === true) queueMicrotask(() => control.open());
      return control;
    }
    case 'timepicker': {
      const control = createTimePicker(components.timepicker.config(state));
      const trigger = createButton({ text: `Choose time · ${control.getValue()}`, variant: 'tonal' });
      trigger.on('click', () => control.open());
      control.element.appendChild(trigger.element);
      const changed = () => {
        const time = control.getTimeObject();
        const value = [time.hours, time.minutes, ...(state.showSeconds ? [time.seconds || 0] : [])].map(value => String(value).padStart(2, '0')).join(':');
        sync({ value });
        trigger.setText(`Choose time · ${control.getValue()}`);
      };
      control.on('change', changed);
      control.on('confirm', () => { changed(); message(`Selected: ${control.getValue()}`); });
      control.on('open', () => message('Time picker opened'));
      control.on('close', () => message('Time picker closed'));
      return { element: control.element, destroy: () => { trigger.destroy(); control.destroy(); } };
    }
    case 'checkbox': {
      const report = (nextState: string) => {
        if (current) current.state = nextState;
        post({ type: 'md3:checkbox', state: nextState });
      };
      if (state.family !== true) {
        const checkbox = createCheckbox(components.checkbox.config(state));
        if (!String(state.label).trim()) checkbox.input.setAttribute('aria-label', 'Checkbox');
        checkbox.on('change', () => {
          const nextState = checkbox.isChecked() ? 'checked' : 'unchecked';
          report(nextState);
          message(`Checkbox ${nextState}`);
        });
        return checkbox;
      }
      // The m3.material.io checkbox guidelines' parent and children:
      // checking the parent checks every child, unchecking it unchecks them, and a mix
      // makes it indeterminate; checking an indeterminate parent checks them all.
      const { label, value: _value, checked: _checked, indeterminate: _indeterminate, name, ...common } = components.checkbox.config(state);
      const specs = currentCheckboxChildren(state);
      const children = specs.map(child => createCheckbox({ ...common, name: name || 'additions', label: child.label, value: child.value, checked: checkboxChildChecked(state, child.value) }));
      const parentBox = createCheckbox({ ...common, label: label || 'Additions', checked: state.state === 'checked', indeterminate: state.state === 'indeterminate' });
      parentBox.input.setAttribute('aria-controls', children.map(child => child.input.id).join(' '));
      const reflect = () => {
        const on = children.filter(child => child.isChecked()).length;
        // uncheck() first: a mixed parent must not also be checked, or a click would uncheck it.
        if (on === children.length) parentBox.check();
        else if (on === 0) parentBox.uncheck();
        else { parentBox.uncheck(); parentBox.setIndeterminate(true); }
        const nextState = on === children.length ? 'checked' : on === 0 ? 'unchecked' : 'indeterminate';
        const checkedChildren = children.flatMap((child, index) => child.isChecked() ? [specs[index]!.value] : []).join(',') || '__none__';
        // The page applies md3:values with update(false), so this report does not rebuild the preview.
        sync({ state: nextState, checkedChildren });
        report(nextState);
        message(on === 0 ? `No ${label ? label.toLowerCase() : 'additions'}` : `${on} of ${children.length} ${label ? label.toLowerCase() : 'additions'}`);
      };
      // Only user changes: check() and uncheck() emit change as well, without nativeEvent.
      parentBox.on('change', ({ checked, nativeEvent }) => {
        if (!nativeEvent) return;
        children.forEach(child => (checked ? child.check() : child.uncheck()));
        reflect();
      });
      children.forEach(child => child.on('change', ({ nativeEvent }) => { if (nativeEvent) reflect(); }));
      // A checkbox is inline-flex: the children stack in a column, indented under the parent.
      const host = document.createElement('div');
      host.style.cssText = 'display:flex;flex-direction:column;align-items:flex-start';
      const list = document.createElement('div');
      list.style.cssText = 'display:flex;flex-direction:column;align-items:flex-start;padding-inline-start:24px';
      list.append(...children.map(child => child.element));
      host.append(parentBox.element, list);
      return { element: host, destroy: () => { parentBox.destroy(); children.forEach(child => child.destroy()); } };
    }
    case 'button': {
      const button = createButton(components.button.config(state));
      button.on('click', clicked);
      // The same path as the icon button: a toggle's change writes the Selected control.
      button.on('change', ({ selected }) => {
        if (current) current.selected = selected;
        post({ type: 'md3:selected', selected });
        message(selected ? 'Button selected' : 'Button deselected');
      });
      return button;
    }
    case 'icon-button': {
      const button = createIconButton(components['icon-button'].config(state));
      button.on('click', clicked);
      button.on('change', ({ selected }) => {
        if (current) current.selected = selected;
        post({ type: 'md3:selected', selected });
        message(selected ? 'Icon button selected' : 'Icon button deselected');
      });
      return button;
    }
    case 'button-group': {
      const group = createButtonGroup(components['button-group'].config(state));
      group.on('click', event => message(`${event.button.element.getAttribute('aria-label') || 'Action'} clicked`));
      group.on('change', event => message(event.values.length ? `Selected: ${event.values.join(', ')}` : 'Selection cleared'));
      const { groupSet } = state;
      if (groupSet !== 'select-size' && groupSet !== 'price') return group;

      defineCard();
      const card = document.createElement('m-card');
      card.setAttribute('variant', 'outlined');
      const title = document.createElement('h2');
      title.slot = 'headline';
      title.dataset.actionContext = '';
      title.style.cssText = 'margin:0;font:inherit';
      const body = document.createElement('div');
      body.style.cssText = 'display:grid;min-width:0;gap:12px';
      const choices = document.createElement('div');
      choices.style.overflowX = 'auto';
      choices.append(group.element);
      body.append(choices);
      let order: ReturnType<typeof createButton> | undefined;
      if (groupSet === 'select-size') {
        title.textContent = 'Oat latte';
        const detail = document.createElement('p');
        detail.dataset.actionContext = '';
        detail.style.margin = '0';
        const prices: Record<string, string> = { '8oz': '$3.50', '12oz': '$4.25', '16oz': '$5.00' };
        const size = () => group.getSelected()[0];
        const update = () => {
          const value = size();
          detail.textContent = value ? `${value} · ${prices[value]}` : 'Choose a cup size';
          if (value) order?.enable(); else order?.disable();
        };
        order = createButton({ text: 'Add to order', variant: 'tonal' });
        order.element.slot = 'actions';
        order.element.dataset.actionContext = '';
        order.on('click', () => {
          const value = size();
          if (value) detail.textContent = `${value} oat latte added · ${prices[value]}`;
        });
        group.on('change', update);
        update();
        body.append(detail);
        card.append(order.element);
      } else {
        title.textContent = 'Restaurants nearby';
        const results = document.createElement('m-list');
        results.dataset.actionContext = '';
        results.setAttribute('aria-label', 'Matching restaurants');
        results.setAttribute('selection', 'none');
        const restaurants = [
          ['Cedar Falafel', '$'],
          ['Juniper Kitchen', '$$'],
          ['Otto House', '$$$'],
          ['The Glasshouse', '$$$$'],
        ] as const;
        const update = () => {
          const selected = group.getSelected();
          results.replaceChildren(...restaurants.filter(([, price]) => !selected.length || selected.includes(price)).map(([name, price]) => {
            const item = document.createElement('m-list-item');
            item.setAttribute('headline', name);
            item.setAttribute('trailing-text', price);
            return item;
          }));
        };
        group.on('change', update);
        update();
        body.append(results);
      }
      card.append(title, body);
      const element = document.createElement('section');
      element.className = 'button-group-scene';
      element.style.cssText = 'width:min(400px,calc(100vw - 64px));min-width:0';
      element.append(card);
      return { element, destroy: () => { order?.destroy(); group.destroy(); } };
    }
    case 'segmented-button': {
      const segmented = createSegmentedButton(components['segmented-button'].config(state));
      segmented.on('change', event => message(event.value.length ? `Selected: ${event.selected.map(segment => segment.element.textContent?.trim() || segment.value).join(', ')}` : 'Selection cleared'));
      return segmented;
    }
    case 'split-button': {
      const button = createSplitButton(components['split-button'].config(state));
      button.on('click', clicked);
      button.on('expand', () => message('Menu opened'));
      button.on('collapse', () => message('Menu closed'));
      button.on('select', event => message(event.item && 'text' in event.item ? `Selected: ${event.item.text}` : 'Menu option selected'));
      const { menu } = state;
      if (menu !== 'playback-speed' && menu !== 'slideshow' && menu !== 'enamel') return button;

      defineCard();
      const card = document.createElement('m-card');
      card.setAttribute('variant', 'outlined');
      const title = document.createElement('h2');
      title.slot = 'headline';
      title.dataset.actionContext = '';
      title.style.cssText = 'margin:0;font:inherit';
      title.textContent = { 'playback-speed': 'Coastal trail', slideshow: 'New trail proposal', enamel: 'Camp enamel mug' }[menu];
      const context = document.createElement('div');
      context.dataset.actionContext = '';
      context.style.cssText = 'display:grid;min-width:0;gap:8px;margin-bottom:12px';
      const detail = document.createElement('p');
      detail.style.margin = '0';
      const controls = document.createElement('div');
      controls.style.cssText = 'display:flex;align-items:center;flex-wrap:wrap;gap:8px;overflow-x:auto';
      let action: ReturnType<typeof createButton> | undefined;
      let playback: Animation | undefined;
      if (menu === 'enamel') {
        const colors: Record<string, string> = { Navy: '#23395b', Black: '#252525', White: '#fff', Forest: '#315643', Cherry: '#982e3c' };
        const swatch = document.createElement('span');
        swatch.setAttribute('aria-hidden', 'true');
        swatch.style.cssText = 'display:inline-block;width:12px;height:12px;margin-inline-end:8px;border:1px solid var(--mtrl-sys-color-outline);border-radius:50%';
        const description = document.createTextNode('');
        detail.append(swatch, description);
        let color = 'Navy';
        let quantity = 0;
        const update = () => {
          swatch.style.backgroundColor = colors[color]!;
          description.textContent = quantity ? `${color} · ${quantity} in cart` : `${color} · 12 fl oz`;
        };
        button.on('select', event => {
          if (!event.item || !('text' in event.item) || !Object.hasOwn(colors, event.item.text)) return;
          color = event.item.text;
          update();
        });
        button.on('click', () => { quantity++; update(); });
        update();
      } else {
        const media = document.createElement('div');
        media.style.cssText = 'overflow:hidden;border-radius:12px';
        const image = document.createElement('img');
        image.style.cssText = 'display:block;width:100%;height:clamp(72px,23vw,104px);object-fit:cover';
        media.append(image);
        context.append(media);
        if (menu === 'playback-speed') {
          image.src = landscape(1);
          image.alt = 'Illustrated coastal hills';
          let speed = 1;
          let playing = false;
          const update = () => {
            detail.textContent = `${playing ? 'Playing' : 'Paused'} at ${speed}×`;
            if (playback) playback.playbackRate = speed;
          };
          const setSpeed = (label: string) => {
            const rate = Number(label.replace(/[x×]$/, ''));
            if (Number.isFinite(rate) && rate > 0) { speed = rate; update(); }
          };
          action = createButton({ text: 'Play preview', icon: symbols.playArrow, variant: 'tonal' });
          action.element.dataset.actionContext = '';
          action.on('click', () => {
            playing = !playing;
            if (playing && !playback && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
              playback = image.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }], { duration: 8000, iterations: Infinity, direction: 'alternate' });
            }
            if (playing) playback?.play(); else playback?.pause();
            action?.setText(playing ? 'Pause preview' : 'Play preview').setIcon(playing ? symbols.pause : symbols.playArrow);
            update();
          });
          button.on('click', () => setSpeed(String(state.text)));
          button.on('select', event => { if (event.item && 'text' in event.item) setSpeed(event.item.text); });
          update();
        } else {
          const slides = ['Trail entrance', 'Viewpoint', 'Route through the hills'];
          let index = 0;
          let presenting = false;
          const showSlide = (presenter = false) => {
            const name = slides[index]!;
            image.src = landscape(index);
            image.alt = name;
            detail.textContent = presenter ? `Speaker note: introduce the ${name.toLowerCase()}.` : `${presenting ? 'Presenting slide' : 'Slide'} ${index + 1} of ${slides.length} · ${name}`;
          };
          action = createButton({ text: 'Next slide', variant: 'tonal' });
          action.element.dataset.actionContext = '';
          action.on('click', () => { index = (index + 1) % slides.length; showSlide(); });
          button.on('click', () => { presenting = true; showSlide(); });
          button.on('select', event => {
            if (event.item && 'id' in event.item && event.item.id === 'presenter') showSlide(true);
            else { presenting = true; index = 0; showSlide(); }
          });
          showSlide();
        }
      }
      context.append(detail);
      if (action) controls.append(action.element);
      controls.append(button.element);
      card.append(title, context);
      const element = document.createElement('section');
      element.className = 'split-button-scene';
      element.style.cssText = 'width:min(400px,calc(100vw - 64px));min-width:0';
      element.append(card);
      if (menu === 'enamel') {
        element.style.cssText = 'width:min(400px,calc(100vw - 24px));min-width:0;margin-inline:-8px';
        card.setAttribute('actions-align', 'end');
        controls.slot = 'actions';
        // Give the large preset nearly the full card width on phones.
        controls.style.cssText = 'display:block;width:max-content;max-width:calc(100% + 26px);margin-inline:-13px;padding:4px 2px;box-sizing:border-box;overflow-x:auto';
      }
      card.append(controls);
      return { element, destroy: () => { playback?.cancel(); action?.destroy(); button.destroy(); } };
    }
    case 'fab': {
      const button = createFab(components.fab.config(state));
      if (state.lowered) button.lower();
      button.on('click', clicked);
      return button;
    }
    case 'fab-menu': {
      const control = createFabMenu(components['fab-menu'].config(state));
      // An open the page performs at load is not a visitor's event. Same idea as
      // the snackbar's openedByPage on the communication branch, written here;
      // the two meet on main. It is not reported. The call waits until the FAB
      // is in the stage: render appends the element after create returns.
      let openedByPage = state.open === true;
      control.on('open', () => {
        if (openedByPage) { openedByPage = false; return; }
        message('Menu opened');
      });
      control.on('close', () => message('Menu closed'));
      control.on('select', ({ id }) => message(`${id} chosen`));
      if (state.open === true) setTimeout(() => control.open(), 0);
      return control;
    }
    case 'extended-fab': {
      const button = createExtendedFab(components['extended-fab'].config(state));
      if (state.collapsed) button.collapse();
      if (state.lowered) button.lower();
      button.on('click', clicked);
      return button;
    }
  }
}
const fingerprint = ({ theme, mode, contrast, ...state }: ComponentState) => JSON.stringify(state);
function render(state: ComponentState, reset = false) {
  // The theme's sheets load on first use (theme-sheets.ts); the mode applies at once.
  applyTheme(document, String(state.theme));
  document.documentElement.dataset.themeMode = String(state.mode);
  document.documentElement.dataset.themeContrast = String(state.contrast ?? 'standard');
  document.documentElement.style.colorScheme = String(state.mode);
  if (!reset && current && fingerprint(current) === fingerprint(state)) { current = state; return; }
  generation++;
  disposing = true;
  try { component?.destroy(); } finally { disposing = false; }
  component = create(state);
  stage.replaceChildren(component.element);
  current = state;
}
window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== parent || event.data?.type !== 'md3:configure') return;
  try {
    render(normalizeComponentState(slug, event.data.state), event.data.reset === true);
    if (event.data.reset === true) post({ type: 'md3:reset' });
  }
  catch (error) { console.error(error); post({ type: 'md3:error' }); }
});
window.addEventListener('pagehide', () => component?.destroy());
// Preserve the appearance applied before paint instead of briefly rendering the light defaults.
// `?scenario=` opens on a scenario's options (the Overview's sections, component-overview.ts).
const scenarioOptions = components[slug].scenarios.find(scenario => scenario.id === new URLSearchParams(location.search).get('scenario'))?.options ?? {};
render(normalizeComponentState(slug, {
  ...initialComponentState(slug),
  ...scenarioOptions,
  theme: document.documentElement.dataset.theme,
  mode: document.documentElement.dataset.themeMode,
  contrast: document.documentElement.dataset.themeContrast,
}));
post({ type: 'md3:ready' });
