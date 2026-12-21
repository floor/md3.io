import createBadge, { type BadgeConfig } from 'material/components/badge';
import createIconButton from 'material/components/icon-button';
import createList, { type ListItem } from 'material/components/list';
import createNavigationBar from 'material/components/navigation-bar';
import { createAppBar } from 'material/components/top-app-bar';
import { symbols } from '../../shared/icons';

function heading(text: string): HTMLHeadingElement {
  const element = document.createElement('h2');
  element.textContent = text;
  return element;
}

function mailScene(host: HTMLElement, config: BadgeConfig, message: (value: string) => void) {
  const folders = [
    { id: 'inbox', label: 'Inbox', icon: symbols.inbox, activeIcon: symbols.inboxFill, active: true, rows: [
      { headline: 'Maya Patel', supportingText: 'Your order has shipped' },
      { headline: 'Studio calendar', supportingText: 'Updated time for Monday’s review' },
    ] },
    { id: 'sent', label: 'Sent', icon: symbols.send, rows: [
      { headline: 'To: Luca Bianchi', supportingText: 'Notes from today’s review' },
    ] },
    { id: 'archive', label: 'Archive', icon: symbols.archive, rows: [
      { headline: 'Travel desk', supportingText: 'Booking confirmation' },
    ] },
  ];
  const inbox = folders[0]!;
  const title = heading(inbox.label);
  const list = document.createElement('m-list');
  list.setAttribute('aria-label', 'Messages');
  list.setAttribute('selection', 'none');
  const showFolder = (folder: typeof inbox) => {
    title.textContent = folder.label;
    list.replaceChildren(...folder.rows.map(({ headline, supportingText }) => {
      const item = document.createElement('m-list-item');
      item.setAttribute('headline', headline);
      item.setAttribute('supporting-text', supportingText);
      return item;
    }));
  };
  showFolder(inbox);
  const bar = createNavigationBar({ items: folders, itemLayout: 'vertical', ariaLabel: 'Mail folders' });
  host.append(title, list, bar.element);

  // The navigation factory marks the active button with aria-current. Its
  // built-in badge takes a label but has no max, color or position controls.
  const target = bar.element.querySelector<HTMLElement>('[aria-current="page"]')!;
  const badge = createBadge({ ...config, target });
  badge.wrapper?.classList.add('badge-scene__inbox');
  if (badge.isVisible()) {
    badge.element.id = 'inbox-unread-count';
    target.setAttribute('aria-describedby', badge.element.id);
  }
  bar.on('select', ({ index }) => {
    const folder = folders[index]!;
    showFolder(folder);
    message(folder.label);
  });
  return () => { badge.destroy(); bar.destroy(); };
}

function chatScene(host: HTMLElement, config: BadgeConfig, message: (value: string) => void) {
  const badge = createBadge(config);
  const items: ListItem[] = [
    { id: 'studio', headline: 'Studio group', supportingText: 'Maya: I’ve sent the new sketches', leading: { type: 'avatar', content: 'S' }, trailing: { type: 'custom', content: badge.element } },
    { id: 'luca', headline: 'Luca Bianchi', supportingText: 'See you at the station', leading: { type: 'avatar', content: 'L' }, trailing: { type: 'text', content: '9:24' } },
    { id: 'riley', headline: 'Riley Chen', supportingText: 'Photos from the lake', leading: { type: 'avatar', content: 'R' }, trailing: { type: 'text', content: '8:10' } },
  ];
  const list = createList({ items, ariaLabel: 'Conversations' });
  host.append(heading('Chats'), list.element);
  list.on('select', ({ item }) => message(`Selected ${item.headline}`));
  return () => { list.destroy(); badge.destroy(); };
}

function notificationScene(host: HTMLElement, config: BadgeConfig, message: (value: string) => void) {
  const bar = createAppBar({ title: 'Workspace', scrollable: false });
  const bell = createIconButton({ icon: symbols.notifications, ariaLabel: 'Notifications' });
  bar.addTrailingElement(bell.element);
  const badge = createBadge({ ...config, target: bell.element });
  if (badge.isVisible()) {
    badge.element.id = 'workspace-new-notification';
    bell.element.setAttribute('aria-describedby', badge.element.id);
  }
  const summary = document.createElement('p');
  summary.className = 'badge-scene__summary';
  summary.textContent = 'Today';
  const list = createList({
    ariaLabel: 'Notifications', trackSelection: false,
    items: [{ headline: 'Design review', supportingText: 'Maya shared new sketches' }],
  });
  const panel = document.createElement('div');
  panel.id = 'workspace-notifications';
  panel.hidden = true;
  panel.append(list.element);
  bell.element.setAttribute('aria-controls', panel.id);
  bell.element.setAttribute('aria-expanded', 'false');
  bell.on('click', () => {
    const open = panel.hidden;
    panel.hidden = !open;
    bell.element.setAttribute('aria-expanded', String(open));
    message(open ? 'Notifications opened' : 'Notifications closed');
  });
  host.classList.add('badge-scene--app-bar');
  host.append(bar.element, summary, panel);
  return () => { badge.destroy(); bell.destroy(); bar.destroy(); list.destroy(); };
}

export function createBadgeScene(scene: 'mail' | 'chat' | 'notifications', config: BadgeConfig, message: (value: string) => void) {
  const element = document.createElement('div');
  element.className = 'badge-scene';
  const mount = { mail: mailScene, chat: chatScene, notifications: notificationScene }[scene];
  return { element, destroy: mount(element, config, message) };
}
