import { createSortHeaderDemo } from './catalog/sort-header-demo';
import { sortHeaderRows, sortHeaderCaption } from '../shared/content/sort-header';
import { createDurationPicker } from 'material-addons/components/duration-picker';
import { createDateTimePicker } from 'material-addons/components/date-time-picker';
import { createDateTimeRange } from 'material-addons/components/date-time-range';
import { createTimeText } from 'material-addons/components/time-text';
import './carousel-engine';
import { applyTheme } from './theme-sheets';
import { createPreviewCard } from 'material-addons/components/preview-card';
import { previewCardLink } from '../shared/content/preview-card';
import { createPageIndicator } from 'material-addons/components/page-indicator';
import { createTransferList } from 'material-addons/components/transfer-list';
import { createAvatarGroup } from 'material-addons/components/avatar-group';
import { createAvatar } from 'material-addons/components/avatar';
import { createColorPicker } from 'material-addons';
import { createEventCalendar } from 'material-addons/components/event-calendar';
import { createExpansionPanel } from 'material-addons/components/expansion-panel';
import { createImageList } from 'material-addons/components/image-list';
import { createLink } from 'material-addons/components/link';
import { createLongList } from 'material-addons/components/long-list';
import { createScrim } from 'material-addons/components/scrim';
import { createScrollArea } from 'material-addons/components/scroll-area';
import { scrimOpacity } from '../shared/content/scrim';
import { createSkeleton } from 'material-addons/components/skeleton';
import { scrollAreaContent, scrollAreaHeight, scrollAreaItems } from '../shared/content/scroll-area';
import { wireStepperDemo } from '../shared/content/stepper-demo-runtime';
import 'material/elements/css/button';
import 'material/elements/css/card';
import { defineButton, defineCard } from 'material/elements';
import { createStepper } from 'material-addons/components/stepper';
import { createFormPreview } from './form-preview';
import createBadge from 'material/components/badge';
import { createBadgeScene } from './badge-scenes';
import { createProgressScene } from './progress-scene';
import { createLoadingIndicatorScene } from './loading-indicator-scene';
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
import { createAppBarScene } from './app-bar-scene';
import { createToolbarScene } from './toolbar-scene';
import { createSwitchScene } from './switch-scene';
import createRadios from 'material/components/radios';
import { createSliderScene } from './slider-scene';
import { createTextFieldScene } from './text-field-scene';
import createSelect from 'material/components/select';
import { createSearchScene } from './search-scene';
import createDatePicker from 'material/components/datepicker';
import createTimePicker from 'material/components/timepicker';
import { createScrollFieldScene } from './scroll-field-scene';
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
import 'material/elements/css/text-field';
import { defineTextField } from 'material/elements';
import { defineCheckbox, defineChips, defineDivider, defineIconButton, defineList, defineProgress, defineRadios, defineSlider } from 'material/elements';
import createButton from 'material/components/button';
import { createButtonScene } from './button-scene';
import createIconButton from 'material/components/icon-button';
import { createIconButtonScene } from './icon-button-scene';
import createButtonGroup from 'material/components/button-group';
import createSplitButton from 'material/components/split-button';
import { createSegmentedScene } from './segmented-scene';
import { createScaffold } from 'material/components/scaffold';
import createFab from 'material/components/fab';
import { createFabScene } from './fab-scene';
import createFabMenu from 'material/components/fab-menu';
import createExtendedFab from 'material/components/extended-fab';
import { createExtendedFabScene } from './extended-fab-scene';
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
import previewPhotos from './photo-preview-map';

const PICSUM_INLINE = /https:\/\/picsum\.photos\/id\/(\d+)\/(\d+)\/(\d+)/g;
const localPreviewPhotos = <T>(value: T): T => {
  if (typeof value === 'string') {
    return (value.includes('picsum.photos/id/')
      ? value.replace(PICSUM_INLINE, (m, id: string, w: string, h: string) => previewPhotos[`${id}/${w}/${h}`] ?? m)
      : value) as T;
  }
  if (Array.isArray(value)) return value.map(localPreviewPhotos) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, localPreviewPhotos(v)])) as T;
  }
  return value;
};

// Sheet content is markup. Defining the elements here lets the material components in
// that markup upgrade on the stage, the same tags the code tabs write.
defineCheckbox();
defineRadios();
defineButton();
defineCard();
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

const snackbarScenes = {
  'email-archived-undo': {
    title: 'Inbox', action: 'Archive email', inbox: true,
  },
  'saved-to-album': {
    title: 'Vacation album', detail: 'Lakeside trail', action: 'Save photo',
    before: 'Photo library', after: 'Saved to Vacation', photo: landscape(1),
  },
  'all-changes-saved': {
    title: 'Project notes', detail: 'Review the layout on Friday.', action: 'Save changes',
    before: 'Unsaved changes', after: 'Draft up to date', draft: true,
  },
  'photo-added': {
    title: 'Natural Light album', detail: 'Morning in the hills', action: 'Add photo',
    before: 'Photo library', after: 'Added to Natural Light', photo: landscape(0),
  },
} as const;
let lastSnackbarScene: string | null = null;
function currentSnackbarScene() {
  const requested = new URLSearchParams(location.search).get('scenario');
  // The frame URL carries the scenario in embedded figures. In the full
  // playground the parent owns the selector and can change it without a reload.
  const selection = window.frameElement?.id === 'preview'
    ? parent.document.querySelector<HTMLElement & { value?: string }>('#scenario')
    : null;
  const selected = selection
    ? new URLSearchParams(parent.location.search).get('scenario') ?? selection.value
    : requested;
  // Keep the context when an edit marks the scenario Custom. Default returns
  // to the standalone demo.
  if (selected !== 'custom') lastSnackbarScene = selected ?? null;
  return lastSnackbarScene && Object.hasOwn(snackbarScenes, lastSnackbarScene)
    ? snackbarScenes[lastSnackbarScene as keyof typeof snackbarScenes]
    : undefined;
}

function create(state: ComponentState) {
  const instance = generation;
  const message = (value: string) => { if (instance === generation) report(value); };
  const sync = (values: ComponentState) => { if (instance === generation) syncValues(values); };
  switch (slug) {
    case 'sort-header': return createSortHeaderDemo(components['sort-header'].config(state), sortHeaderRows(state), sortHeaderCaption(state));
    case 'preview-card': {
      const link = previewCardLink(state);
      const host = document.createElement('div');
      const trigger = document.createElement('a');
      trigger.className = 'text-link';
      trigger.href = link.href;
      trigger.textContent = link.text;
      trigger.target = '_blank';
      trigger.rel = 'noopener';
      host.append(trigger);
      const preview = createPreviewCard({ ...components['preview-card'].config(state), trigger });
      return { element: host, destroy: () => { preview.destroy(); host.remove(); } };
    }
    case 'page-indicator': {
      const { element } = createPageIndicator(components['page-indicator'].config(state));
      return { element, destroy: () => element.remove() };
    }
    case 'transfer-list': {
      const transfer = createTransferList(components['transfer-list'].config(state));
      transfer.on('change', ({ source, target, movedIds, direction }) => {
        transfer.setData({ source, target });
        const options = transfer.getOptions();
        const destination = direction === 'to-target' ? options.targetLabel : options.sourceLabel;
        message(`Moved ${movedIds.length} ${movedIds.length === 1 ? 'item' : 'items'} to ${destination}`);
      });
      return transfer;
    }
    case 'avatar-group': return createAvatarGroup(components['avatar-group'].config(state));
    case 'duration-picker': return createDurationPicker({ ...components['duration-picker'].config(state), onChange: value => message(value === null ? 'Duration incomplete' : `Duration: ${value} seconds`) });
    case 'date-time-picker': return createDateTimePicker({ ...components['date-time-picker'].config(state), onChange: value => message(value ? `Selected ${value}` : 'Date and time incomplete') });
    case 'date-time-range': return createDateTimeRange({ ...components['date-time-range'].config(state), onChange: value => message(value ? `Selected ${value}` : 'Date-time range incomplete') });
    case 'time-text': return createTimeText(components['time-text'].config(state));
    case 'avatar': return createAvatar(components.avatar.config(state));
    case 'colorpicker': return createColorPicker(components.colorpicker.config(state));
    case 'event-calendar': {
      const calendar = createEventCalendar(components['event-calendar'].config(state));
      calendar.on('rangechange', request => {
        calendar.setOptions({ view: request.view, date: request.date });
        message(`${request.view === 'agenda' ? 'Agenda' : 'Month'} view · ${request.date}`);
      });
      calendar.on('eventactivate', activation => {
        message(`Selected event: ${activation.event.title}`);
      });
      return calendar;
    }
    case 'expansion-panel': return createExpansionPanel({ ...components['expansion-panel'].config(state), onChange: ({ open }) => message(open ? 'Panel expanded' : 'Panel collapsed') });
    case 'form': return createFormPreview(components.form.config(state), message);
    case 'image-list': return createImageList(components['image-list'].config(state));
    case 'link': {
      const link = createLink(components.link.config(state));
      link.addEventListener('click', event => {
        if (link.getAttribute('href')?.startsWith('#')) {
          event.preventDefault();
          message(`Navigated to ${link.getAttribute('href')}`);
        }
      });
      return { element: link, destroy: () => link.remove() };
    }
    case 'long-list': return createLongList(components['long-list'].config(state));
    case 'scrim': {
      const host = document.createElement('div');
      host.style.display = 'flex';
      host.style.flexDirection = 'column';
      host.style.gap = '12px';
      host.style.width = 'min(100%, 420px)';
      const card = createCard({ variant: 'outlined', headline: 'Workshop preview', supportingText: 'Design workshop · Thursday at 10:00' });
      card.element.style.position = 'relative';
      card.element.style.overflow = 'hidden';
      card.element.style.setProperty('--mtrl-scrim-opacity', scrimOpacity(state));
      const scrim = createScrim(components.scrim.config(state));
      card.element.append(scrim);
      const toggleBtn = createButton({ text: scrim.hidden ? 'Show scrim' : 'Hide scrim', variant: 'tonal' });
      const syncScrim = (visible: boolean) => {
        scrim.hidden = !visible;
        toggleBtn.setText(visible ? 'Hide scrim' : 'Show scrim');
        message(visible ? 'Scrim shown' : 'Scrim hidden');
      };
      toggleBtn.on('click', () => syncScrim(scrim.hidden));
      scrim.addEventListener('click', () => syncScrim(false));
      host.append(toggleBtn.element, card.element);
      return { element: host, destroy: () => { toggleBtn.destroy(); card.destroy(); host.remove(); } };
    }
    case 'scroll-area': {
      const items = scrollAreaItems[scrollAreaContent(state)];
      const list = createList({
        items: items.map((item, i) => ({ id: `row-${i}`, headline: item.title, supportingText: item.detail })),
        trackSelection: false,
      });
      const area = createScrollArea({ ...components['scroll-area'].config(state), children: [list.element] });
      area.style.maxBlockSize = scrollAreaHeight(state);
      return { element: area, destroy: () => { list.destroy(); area.remove(); } };
    }
    case 'skeleton': return createSkeleton(components.skeleton.config(state));
    case 'stepper': {
      const control = createStepper({ ...components.stepper.config(state), onChange: ({ value }) => message(`Step: ${value}`) });
      const dispose = wireStepperDemo(control.element, control);
      return { element: control.element, destroy: () => { dispose(); control.destroy(); } };
    }
    case 'badge': {
      const { scene } = state;
      const config = components.badge.config(state);
      if (scene === 'mail' || scene === 'chat' || scene === 'notifications') return createBadgeScene(scene, config, message);
      const host = document.createElement('div');
      const target = createIconButton({ icon: componentIcons.inbox, ariaLabel: 'Inbox', variant: 'tonal' });
      host.append(target.element);
      const control = createBadge({ ...config, target: target.element });
      target.on('click', () => message('Inbox clicked'));
      return { element: host, destroy: () => { control.destroy(); target.destroy(); } };
    }
    case 'progress': return createProgressScene(state, message);
    case 'loading-indicator': return createLoadingIndicatorScene(state, message);
    case 'snackbar': {
      const control = createSnackbar(components.snackbar.config(state));
      const scene = currentSnackbarScene();
      const trigger = createButton({ text: scene?.action ?? 'Show snackbar', variant: 'tonal' });
      let element: HTMLElement = trigger.element;
      if (scene) {
        defineCard();
        const card = document.createElement('m-card');
        card.setAttribute('variant', 'outlined');
        card.setAttribute('headline', scene.title);
        const body = document.createElement('div');
        if ('inbox' in scene) {
          const list = document.createElement('m-list');
          list.setAttribute('selection', 'none');
          list.setAttribute('aria-label', 'Inbox messages');
          const emails = [
            { subject: 'Project notes', sender: 'Maya Patel · Today' },
            { subject: 'Travel receipt', sender: 'Luca Bianchi · Yesterday' },
          ];
          // The preset starts after an archive. The first message is still
          // available for the visitor to archive.
          const inbox = [0];
          let archived: number | undefined = 1;
          const empty = document.createElement('p');
          empty.textContent = 'No messages in Inbox';
          const updateInbox = () => {
            list.replaceChildren(...inbox.map(index => {
              const { subject, sender } = emails[index]!;
              const item = document.createElement('m-list-item');
              item.setAttribute('headline', subject);
              item.setAttribute('supporting-text', sender);
              return item;
            }));
            body.replaceChildren(inbox.length ? list : empty);
            if (inbox.length) trigger.enable(); else trigger.disable();
          };
          updateInbox();
          trigger.on('click', () => {
            archived = inbox.shift();
            updateInbox();
            control.show();
          });
          control.on('action', () => {
            if (archived === undefined) return;
            inbox.unshift(archived);
            archived = undefined;
            updateInbox();
          });
        } else {
          const caption = document.createElement('div');
          const status = document.createElement('p');
          status.style.cssText = 'margin:4px 0 0;color:var(--mtrl-sys-color-on-surface-variant);font-size:14px';
          status.textContent = 'draft' in scene ? scene.after : scene.before;
          if ('draft' in scene) {
            defineTextField();
            caption.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr)';
            const draft = document.createElement('m-text-field');
            draft.setAttribute('label', 'Draft');
            draft.setAttribute('value', scene.detail);
            trigger.disable();
            draft.addEventListener('input', () => {
              status.textContent = scene.before;
              trigger.enable();
            });
            caption.append(draft);
          } else {
            const detail = document.createElement('p');
            detail.style.margin = '0';
            detail.textContent = scene.detail;
            caption.append(detail);
          }
          caption.append(status);
          if ('photo' in scene) {
            const image = document.createElement('img');
            image.src = scene.photo;
            image.alt = scene.detail;
            image.style.cssText = 'display:block;width:64px;height:56px;object-fit:cover;border-radius:8px';
            body.style.cssText = 'display:flex;align-items:center;gap:12px';
            body.append(image);
          }
          body.append(caption);
          trigger.on('click', () => {
            status.textContent = scene.after;
            trigger.disable();
            control.show();
          });
          control.on('action', () => {
            status.textContent = scene.before;
            trigger.enable();
          });
        }
        trigger.element.slot = 'actions';
        card.append(body, trigger.element);
        element = document.createElement('section');
        element.className = 'snackbar-scene';
        element.style.cssText = 'width:min(100%,380px);min-width:0';
        element.append(card);
      } else trigger.on('click', () => control.show());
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
      return { element, destroy: () => { control.hide(); control.destroy(); trigger.destroy(); } };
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
      const control = createList(localPreviewPhotos(components.list.config(state)));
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
      const control = createCarousel(localPreviewPhotos(components.carousel.config(state)));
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
      const vertical = state.orientation === 'vertical';
      container.style.cssText = `display:flex;align-items:center;width:100%;max-width:400px;flex-direction:${vertical ? 'column' : 'row'};${vertical ? 'height:200px;' : ''}`;
      control.element.style.flex = '1';
      container.append(control.element);
      const { scene } = state;
      if (scene !== 'settings' && scene !== 'inbox' && scene !== 'card') return { element: container, destroy: () => control.destroy() };

      container.style.cssText = vertical ? 'display:flex;flex-direction:column;min-height:80px' : 'display:flex;width:100%';
      const layout = document.createElement('div');
      layout.style.cssText = vertical ? 'display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)' : 'display:grid;grid-template-columns:minmax(0,1fr)';
      const chrome = 'divider-scene-context';
      const list = (label: string, rows: { title: string; detail?: string; trailing?: string; icon?: string; avatar?: string }[]) => {
        const element = document.createElement('m-list');
        element.className = chrome;
        element.setAttribute('aria-label', label);
        element.setAttribute('selection', 'none');
        element.append(...rows.map(({ title, detail, trailing, icon, avatar }) => {
          const item = document.createElement('m-list-item');
          item.setAttribute('headline', title);
          if (detail) item.setAttribute('supporting-text', detail);
          if (trailing) item.setAttribute('trailing-text', trailing);
          if (icon) item.setAttribute('leading-icon', icon);
          if (avatar) item.setAttribute('leading-avatar', avatar);
          return item;
        }));
        return element;
      };

      let action: ReturnType<typeof createButton> | undefined;
      if (scene === 'settings') {
        const network = list('Network', [
          { title: 'Wi-Fi', trailing: 'Home network', icon: symbols.wifi },
          { title: 'Bluetooth', trailing: 'On', icon: symbols.bluetooth },
        ]);
        const preferences = list('Preferences', [{ title: 'Notifications', trailing: 'On', icon: symbols.notifications }]);
        layout.append(network, container, preferences);
      } else if (scene === 'inbox') {
        layout.append(
          list('First message', [{ title: 'Ada Vale', detail: 'Notes for Saturday', avatar: 'A' }]),
          container,
          list('Second message', [{ title: 'Sam Holt', detail: 'Photos from the lake', avatar: 'S' }]),
        );
      } else {
        const details = document.createElement('p');
        details.className = chrome;
        details.style.cssText = 'margin:0;padding:16px';
        details.textContent = 'Saturday, 10:00–12:00 · Riverside Library';
        layout.append(details, container);
        action = createButton({ text: 'Set reminder', variant: 'tonal' });
        action.on('click', () => {
          action?.setText('Reminder set').disable();
          message('Reminder set');
        });
        if (vertical) {
          const actionArea = document.createElement('div');
          actionArea.className = chrome;
          actionArea.style.cssText = 'display:grid;place-items:center;padding:8px;min-width:0';
          actionArea.append(action.element);
          layout.append(actionArea);
        }
      }

      const card = createCard({
        variant: 'outlined',
        header: { title: { settings: 'Settings', inbox: 'Inbox', card: 'Community workshop' }[scene], class: chrome },
        content: { padding: false, children: [layout] },
        ...(action && !vertical ? { actions: { actions: [action.element], align: 'end', class: chrome } } : {}),
      });
      card.element.classList.add('divider-scene');
      card.element.style.cssText = 'width:min(380px,100%);min-width:0';
      return { element: card.element, destroy: () => { action?.destroy(); control.destroy(); card.destroy(); } };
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
      const control = createBottomSheet(localPreviewPhotos(components['bottom-sheet'].config(state)));
      const trigger = createButton({ text: 'Open bottom sheet', variant: 'tonal' });
      trigger.on('click', () => control.expand());
      control.on('stateChange', event => { sync({ initialState: event.state }); message(`Bottom sheet ${event.state}`); });
      return { element: trigger.element, destroy: () => { control.destroy(); trigger.destroy(); } };
    }
    case 'side-sheet': {
      const control = createSideSheet(localPreviewPhotos(components['side-sheet'].config(state)));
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
      const scenes: Record<string, { title: string; subtitle: string; views: Record<string, [string, string?][]> }> = {
        'trip-planner': { title: 'Your Lisbon weekend', subtitle: '12–15 June · Plan your next stop', views: {
          flights: [['Morning flight', 'London → Lisbon · 08:40–11:25'], ['Afternoon flight', 'London → Lisbon · 14:10–16:55']],
          trips: [['Lisbon weekend', '3 nights · Stay near the old town'], ['Sintra day trip', 'Palaces and gardens · Saturday']],
          explore: [['Ride Tram 28', 'Discover the streets of Alfama'], ['Visit the waterfront', 'An evening walk along the Tagus']],
        } },
        'media-gallery': { title: 'Your saved library', subtitle: 'Something for the journey', views: {
          video: [['A walk along the coast', '8 min · Saved video'], ['A guide to Lisbon', '12 min · Saved video']],
          photos: [['Day at the lake', '24 photos · Summer memories'], ['Mountain morning', '16 photos · Weekend away']],
          audio: [['Weekend playlist', '18 tracks · 1 hr 12 min'], ['Field recordings', '6 tracks · Sounds of the coast']],
        } },
        'recipe-sections': { title: 'Lemon pasta', subtitle: 'Serves 2 · Ready in 20 minutes', views: {
          overview: [['A bright weeknight dinner', 'Pasta, lemon and olive oil'], ['Before you start', 'Bring a large pan of water to the boil']],
          ingredients: [['200 g spaghetti'], ['1 lemon'], ['2 tbsp olive oil']],
          instructions: [['1. Cook the pasta', 'Keep a cup of the cooking water'], ['2. Toss and serve', 'Mix with lemon, olive oil and a splash of water']],
        } },
      };
      const scene = scenes[String(state.tabSet)];
      if (!scene) {
        control.on('change', (event: { value: string }) => { sync({ active: event.value }); message(`Selected: ${event.value}`); });
        return control;
      }
      // Layout belongs to the scene; the card and list keep their own Material styles.
      const host = document.createElement('section');
      host.style.cssText = 'width:min(100%,560px);min-width:0';
      const card = document.createElement('m-card');
      card.setAttribute('variant', 'outlined');
      card.setAttribute('headline', scene.title);
      card.setAttribute('subhead', scene.subtitle);
      const panels = document.createElement('div');
      const views = new Map<string, HTMLElement>();
      control.getTabs().forEach(tab => {
        const value = tab.getValue();
        const panel = document.createElement('section');
        panel.id = `tabs-scene-panel-${instance}-${value}`;
        panel.setAttribute('role', 'tabpanel');
        if (tab.element.id) panel.setAttribute('aria-labelledby', tab.element.id);
        tab.element.setAttribute('aria-controls', panel.id);
        const list = document.createElement('m-list');
        list.setAttribute('selection', 'none');
        for (const [headline, supporting] of scene.views[value] ?? []) {
          const row = document.createElement('m-list-item');
          row.setAttribute('headline', headline);
          if (supporting) row.setAttribute('supporting-text', supporting);
          list.append(row);
        }
        panel.append(list);
        panels.append(panel);
        views.set(value, panel);
      });
      const show = (value: string) => {
        views.forEach((panel, key) => { panel.hidden = key !== value; });
      };
      show(control.getValue() ?? String(state.active));
      control.on('change', (event: { value: string }) => {
        show(event.value);
        sync({ active: event.value });
        message(`Selected: ${event.value}`);
      });
      card.append(control.element, panels);
      host.append(card);
      return { element: host, destroy: () => { control.destroy(); host.remove(); } };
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
    case 'app-bar': return createAppBarScene(state, message);
    case 'toolbar': return createToolbarScene(state, message);

    case 'switch': return createSwitchScene(state, sync, message);
    case 'radios': {
      const control = createRadios(components.radios.config(state));
      control.element.setAttribute('aria-label', radioAriaLabel(state));
      const scenes: Record<string, { title: string; subtitle: string; action: string; confirmation: string }> = {
        'express-delivery': { title: 'Delivery for your order', subtitle: 'A new pair of walking shoes', action: 'Confirm delivery', confirmation: 'Delivery confirmed' },
        'catalog-sort': { title: 'Sort hiking gear', subtitle: '24 items in your search results', action: 'Apply sort', confirmation: 'Results sorted' },
        'phone-ringtone': { title: 'Incoming calls', subtitle: 'Choose the ringtone for this phone', action: 'Save ringtone', confirmation: 'Ringtone saved' },
        'app-language': { title: 'App language', subtitle: 'Choose the language used in this app', action: 'Apply language', confirmation: 'Language applied' },
        notifications: { title: 'Notifications', subtitle: 'Updates from your travel planner', action: 'Save preference', confirmation: 'Preference saved' },
      };
      const scene = scenes[String(state.optionSet)];
      if (!scene) {
        control.on('change', () => { sync({ value: control.getValue() ?? '' }); message(`Selected: ${control.getSelected()?.label}`); });
        return control;
      }
      const host = document.createElement('section');
      host.style.cssText = 'width:min(100%,420px);min-width:0';
      const card = document.createElement('m-card');
      card.setAttribute('variant', 'outlined');
      card.setAttribute('headline', scene.title);
      card.setAttribute('subhead', scene.subtitle);
      const choices = document.createElement('div');
      choices.style.overflow = 'auto';
      // Keep whole 48px options visible while reserving the card header and actions.
      const fitChoices = () => { choices.style.maxHeight = `${Math.max(96, Math.floor((window.innerHeight - 200) / 48) * 48)}px`; };
      fitChoices();
      window.addEventListener('resize', fitChoices);
      choices.setAttribute('role', 'region');
      choices.setAttribute('aria-label', `${scene.title} options`);
      const confirmation = document.createElement('div');
      confirmation.setAttribute('role', 'status');
      confirmation.hidden = true;
      const divider = document.createElement('m-divider');
      const apply = document.createElement('m-button');
      apply.setAttribute('slot', 'actions');
      apply.setAttribute('variant', 'filled');
      apply.toggleAttribute('disabled', state.disabled === true);
      apply.textContent = scene.action;
      const confirm = () => {
        if (state.disabled) return;
        confirmation.textContent = `${scene.confirmation}: ${control.getSelected()?.label}`;
        confirmation.hidden = false;
        confirmation.scrollIntoView({ block: 'nearest' });
        message(confirmation.textContent);
      };
      apply.addEventListener('click', confirm);
      control.on('change', () => {
        confirmation.textContent = '';
        confirmation.hidden = true;
        sync({ value: control.getValue() ?? '' });
        message(`Selected: ${control.getSelected()?.label}`);
      });
      choices.append(control.element, confirmation);
      card.append(choices, divider, apply);
      host.append(card);
      return { element: host, destroy: () => { window.removeEventListener('resize', fitChoices); apply.removeEventListener('click', confirm); control.destroy(); host.remove(); } };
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
      const cardTitle = {
        'email-recipients': 'New message',
        'experience-actions': 'Juniper Kitchen',
        'quick-replies': 'Design team',
        'category-filters': 'Filter catalog',
      }[String(state.chipSet)];
      if (!cardTitle) return control;

      defineCard();
      const card = document.createElement('m-card');
      card.setAttribute('variant', 'outlined');
      card.setAttribute('headline', cardTitle);
      const body = document.createElement('div');
      body.style.cssText = 'display:grid;min-width:0;gap:12px';
      const context = (text: string) => {
        const paragraph = document.createElement('p');
        paragraph.style.margin = '0';
        paragraph.textContent = text;
        return paragraph;
      };
      let apply: ReturnType<typeof createButton> | undefined;
      if (state.chipSet === 'email-recipients') {
        card.setAttribute('subhead', 'Design review on Friday');
      } else if (state.chipSet === 'experience-actions') {
        card.setAttribute('subhead', 'Your restaurant review');
        body.append(context('The grilled halloumi and lemon potatoes were excellent.'));
        control.getChips().forEach(chip => chip.on('click', () => message(chip.getLabel())));
      } else if (state.chipSet === 'quick-replies') {
        const incoming = document.createElement('m-card');
        incoming.setAttribute('variant', 'filled');
        incoming.setAttribute('headline', 'Maya Patel');
        incoming.append(context('Here’s the updated layout. Can we send it to the client?'));
        const reply = context('');
        reply.hidden = true;
        control.getChips().forEach(chip => chip.on('click', () => {
          reply.hidden = false;
          reply.textContent = `You: ${chip.getLabel()}`;
          message(`Replied: ${chip.getLabel()}`);
        }));
        body.append(incoming, reply);
      } else {
        const results = context('Choose categories to narrow your results.');
        body.append(results);
        apply = createButton({ text: 'Apply filters', variant: 'tonal' });
        apply.element.slot = 'actions';
        card.append(apply.element);
        apply.on('click', () => {
          const labels = control.getSelectedChips().map(chip => chip.getLabel());
          results.textContent = labels.length ? `Showing: ${labels.join(', ')}` : 'Showing all categories';
          message(results.textContent);
        });
      }
      body.append(control.element);
      card.append(body);
      const element = document.createElement('section');
      element.className = 'chips-scene';
      element.style.cssText = 'width:min(100%,410px);min-width:0';
      element.append(card);
      return { element, destroy: () => { apply?.destroy(); control.destroy(); } };
    }
    case 'slider': return createSliderScene(state, sync, message);
    case 'text-field': return createTextFieldScene(state, sync, message);
    case 'select': {
      const config = components.select.config(state);
      const named = state.selectSet === 'state' || state.selectSet === 'diet';
      // The public top layer escapes the card's clipping surface.
      const control = createSelect({ ...config, ...(named ? { layer: 'top' as const } : {}) });
      if (!String(state.label).trim()) control.textField.input.setAttribute('aria-label', 'Select an option');
      const scenes: Record<string, { title: string; subtitle: string; action: string; confirmation: string }> = {
        state: { title: 'Delivery address', subtitle: 'Alex Morgan · 18 Pine Street', action: 'Save address', confirmation: 'Address saved' },
        diet: { title: 'Meal for your flight', subtitle: 'Lisbon · Lunch included', action: 'Save meal preference', confirmation: 'Meal preference saved' },
      };
      const scene = scenes[String(state.selectSet)];
      if (!scene) {
        control.on('change', () => { sync({ value: control.getValue() || '' }); message(`Selected: ${control.getText()}`); });
        return control;
      }
      const host = document.createElement('section');
      host.style.cssText = 'width:min(100%,420px);min-width:0';
      const card = document.createElement('m-card');
      card.setAttribute('variant', 'outlined');
      card.setAttribute('headline', scene.title);
      card.setAttribute('subhead', scene.subtitle);
      const field = document.createElement('div');
      field.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr);min-width:0';
      field.append(control.element);
      const confirmation = document.createElement('div');
      confirmation.setAttribute('role', 'status');
      confirmation.hidden = true;
      const save = document.createElement('m-button');
      save.setAttribute('slot', 'actions');
      save.setAttribute('variant', 'filled');
      save.toggleAttribute('disabled', state.disabled === true);
      save.textContent = scene.action;
      const confirm = () => {
        if (state.disabled) return;
        confirmation.textContent = `${scene.confirmation}: ${control.getText()}`;
        confirmation.hidden = false;
        message(confirmation.textContent);
      };
      save.addEventListener('click', confirm);
      control.on('change', () => {
        confirmation.hidden = true;
        sync({ value: control.getValue() || '' });
        message(`Selected: ${control.getText()}`);
      });
      card.append(field, confirmation, save);
      host.append(card);
      return { element: host, destroy: () => { save.removeEventListener('click', confirm); control.destroy(); host.remove(); } };
    }
    case 'search': return createSearchScene(state, sync, message);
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
    case 'button': return createButtonScene(state, clicked, selected => {
      if (current) current.selected = selected;
      post({ type: 'md3:selected', selected });
      message(selected ? 'Button selected' : 'Button deselected');
    }, message);
    case 'icon-button': return createIconButtonScene(state, clicked, selected => {
      if (current) current.selected = selected;
      post({ type: 'md3:selected', selected });
      message(selected ? 'Icon button selected' : 'Icon button deselected');
    }, message);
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
    case 'scaffold': {
      // A frame with its panes named, each a placeholder: the scaffold has no playground of its own yet.
      const config = components.scaffold.config(state);
      const names: Record<string, string[]> = { 'list-detail': ['list', 'detail'], 'supporting-pane': ['main', 'supporting'], feed: ['feed'], 'single-pane': ['main'] };
      const panes = Object.fromEntries((names[config.layout ?? 'list-detail'] ?? []).map(pane => { const box = document.createElement('div'); box.textContent = pane; return [pane, box]; }));
      return createScaffold({ ...config, panes });
    }
    case 'segmented-button': return createSegmentedScene(state, message);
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
    case 'fab': return createFabScene(state, clicked);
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
    case 'extended-fab': return createExtendedFabScene(state, clicked, message);
    case 'scroll-fields': return createScrollFieldScene(state, message);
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
let ready = false;
window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== parent) return;
  if (event.data?.type === 'md3:ping') {
    if (ready) post({ type: 'md3:ready', reply: true });
    return;
  }
  if (event.data?.type !== 'md3:configure') return;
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
ready = true;
post({ type: 'md3:ready' });
