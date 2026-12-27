// What the apps in the device stages share (menu-app.ts, snackbar-app.ts, wait-app.ts): finding what was pressed, and a
// list's rows.
type Button = HTMLElement & { selected: boolean };

export const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, selector: string) => root.querySelector<T>(selector)!;
/** What was pressed, on the event's path: a list takes its rows' buttons into its own root. */
export const pressed = (event: Event, selector: string) => event.composedPath().find((node): node is HTMLElement => node instanceof HTMLElement && node.matches(selector)) ?? null;
/** The row a button belongs to, by the name it carries (`data-row`), and a row's button. */
export const rowNamed = (list: Element, value: string) => [...list.children].find(child => child.getAttribute('value') === value);
export const rowOf = (button: HTMLElement) => rowNamed(button.closest('m-list') ?? (button.getRootNode() as ShadowRoot).host, button.dataset.row!)!;
export const buttonOf = (row: Element) => row.querySelector<Button>('m-icon-button')
  ?? row.parentElement?.shadowRoot?.querySelector<Button>(`m-icon-button[data-row="${CSS.escape(row.getAttribute('value')!)}"]`) ?? null;
/** Puts an element back before what followed it, or at the end. */
export const putBack = (parent: Element, item: Element, before: Element | null) => parent.insertBefore(item, before?.parentElement === parent ? before : null);
/** The line that stands in for an empty list. */
const lineOf = (list: Element) => list.parentElement?.querySelector<HTMLElement>('[data-none]') ?? null;
export const empty = (list: Element) => { const none = lineOf(list); if (none) none.hidden = list.childElementCount > 0; };
/**
 * A row leaves its list; returns the way back. The focus its button had goes to the button of the row after it, or of the
 * one before, or to the line an empty list shows: once the list has drawn its rows again, which takes them out and in.
 */
export const takeOut = (row: Element, button: HTMLElement) => {
  const list = row.parentElement!, before = row.nextElementSibling, near = before ?? row.previousElementSibling, focused = button.matches(':focus-within, :focus');
  row.remove();
  empty(list);
  if (focused) requestAnimationFrame(() => {
    const none = near ? null : lineOf(list);
    if (none) none.tabIndex = -1;
    (near ? buttonOf(near) : none)?.focus({ preventScroll: true });
  });
  return () => { putBack(list, row, before); empty(list); };
};
/** The part of the scaffold's pane that scrolls an element. */
export const paneOf = (element: Element): HTMLElement | null => {
  let pane: HTMLElement | null = element.closest<HTMLElement>('[slot="main"]')!.assignedSlot;
  while (pane && pane.scrollHeight <= pane.clientHeight) pane = pane.parentElement;
  return pane;
};
/** Brings a part into view in its pane, and moves nothing else: neither the page nor the device's picture. */
export const intoPane = (element: Element) => {
  const pane = paneOf(element);
  if (!pane) return;
  const box = element.getBoundingClientRect(), room = pane.getBoundingClientRect(), scale = room.height / pane.offsetHeight || 1;
  // What is seen of the pane: a stage may show a part of its device.
  const view = element.closest('.device-stage__viewport')?.getBoundingClientRect() ?? room;
  const top = Math.max(room.top, view.top), bottom = Math.min(room.bottom, view.bottom);
  const by = box.top < top ? box.top - top - 16 * scale : box.bottom > bottom ? box.bottom - bottom + 16 * scale : 0;
  if (by) pane.scrollBy({ top: by / scale });
};
