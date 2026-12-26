// The messaging apps of the list and the badge pages (src/server/chat-screens.ts): a chat pressed opens, is read and can be
// answered. Its badge goes once it is read, and the bar's badge is what is left: a count, or a dot for the groups.
type Field = HTMLElement & { value: string };

export const runChatApp = (visual?: Element): void | (() => void) => {
  const app = visual?.querySelector<HTMLElement>('[data-chat-app]'), chat = app?.querySelector<HTMLElement>('[data-chat]');
  if (!app || !chat) return;
  void import('./scaffold').then(scene => scene.define());
  void import('./app-bar').then(scene => scene.define());
  void import('./icon-button').then(scene => scene.define(visual));
  void import('./text-field').then(scene => scene.define());
  const stop = new AbortController(), { signal } = stop;
  const screen = app.querySelector<HTMLElement>(':scope > m-scaffold')!, log = chat.querySelector<HTMLElement>('[data-chat-log]')!, answer = chat.querySelector<Field>('[data-chat-answer]')!;
  const said = new Map<Element, string[]>();
  let row: Element | undefined, opener: HTMLElement | null | undefined;

  const bubble = (text: string, mine: boolean) => {
    const line = document.createElement('p');
    line.className = `property-chat__line${mine ? ' property-chat__line--mine' : ''}`;
    line.textContent = text;
    log.append(line);
  };
  // Kept here, not on the row: a row that changes is drawn again, and loses the focus it gets back.
  const seen = new WeakSet<Element>();
  const unread = (item: Element) => seen.has(item) ? 0 : Number(item.getAttribute('data-unread') ?? 0);
  const read = (item: Element) => {
    if (!unread(item)) return;
    const list = item.closest('m-list')!, mark = `[data-unread-of="${CSS.escape(item.getAttribute('value') ?? '')}"]`;
    seen.add(item);
    // The list keeps a row's own trailing content in its root.
    (list.shadowRoot?.querySelector(mark) ?? item.querySelector(mark))?.remove();
    const destination = app.querySelector(`m-navigation-bar-item[value="${list.getAttribute('data-for')}"]`);
    const left = [...list.children].reduce((sum, child) => sum + unread(child), 0);
    if (!destination?.hasAttribute('badge')) return;
    if (left && destination.getAttribute('badge')) { destination.setAttribute('badge', String(left)); destination.setAttribute('badge-label', `${left} new`); }
    else if (!left) { destination.removeAttribute('badge'); destination.removeAttribute('badge-label'); }
  };
  const show = (shown: boolean) => {
    chat.hidden = !shown;
    screen.inert = shown;
    if (shown) chat.querySelector<HTMLElement>('[data-chat-back]')?.focus({ preventScroll: true });
    else (opener?.isConnected ? opener : row?.closest<HTMLElement>('m-list'))?.focus({ preventScroll: true });
  };
  app.addEventListener('activate', event => {
    const list = event.target as HTMLElement & { value: string | null };
    if (!list.matches('m-list')) return;
    const value = (event as CustomEvent<{ value: string }>).detail?.value;
    list.value = null;
    row = [...list.children].find(child => child.getAttribute('value') === value);
    if (!row) return;
    opener = list.shadowRoot?.activeElement as HTMLElement | null;
    chat.querySelector('m-app-bar')?.setAttribute('headline', row.getAttribute('headline') ?? row.textContent?.trim() ?? '');
    log.replaceChildren();
    bubble(row.getAttribute('supporting-text') ?? '', false);
    for (const line of said.get(row) ?? []) bubble(line, true);
    answer.value = '';
    read(row);
    show(true);
  }, { signal });
  // A destination chosen has nothing left to tell: its badge goes.
  app.addEventListener('change', event => {
    const { value } = (event as CustomEvent<{ value?: string }>).detail ?? {};
    const chosen = value && (event.target as Element).matches('m-navigation-bar, m-navigation-rail') ? app.querySelector(`:is(m-navigation-bar-item, m-navigation-rail-item)[value="${CSS.escape(value)}"]`) : null;
    for (const name of ['badge', 'badge-label']) chosen?.removeAttribute(name);
  }, { signal });
  const send = () => {
    const text = answer.value.trim();
    if (!text || !row) return;
    said.set(row, [...said.get(row) ?? [], text]);
    bubble(text, true);
    answer.value = '';
  };
  chat.querySelector('[data-chat-back]')?.addEventListener('click', () => show(false), { signal });
  chat.querySelector('[data-chat-send]')?.addEventListener('click', send, { signal });
  chat.addEventListener('keydown', event => {
    if (event.key === 'Escape') show(false);
    else if (event.key === 'Enter' && event.target === answer) send();
  }, { signal });
  return () => stop.abort();
};
