// What the apps in the device stages share (snackbar-app.ts, wait-app.ts): finding what was pressed, and a list's rows.
type Button = HTMLElement & { selected: boolean };

export const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, selector: string) => root.querySelector<T>(selector)!;
/** What was pressed, on the event's path: a list takes its rows' buttons into its own root. */
export const pressed = (event: Event, selector: string) => event.composedPath().find((node): node is HTMLElement => node instanceof HTMLElement && node.matches(selector)) ?? null;
/** The row a button belongs to, by the name it carries (`data-row`), and a row's button. */
export const rowNamed = (list: Element, value: string) => [...list.children].find(child => child.getAttribute('value') === value);
export const rowOf = (button: HTMLElement) => rowNamed(button.closest('m-list') ?? (button.getRootNode() as ShadowRoot).host, button.dataset.row!)!;
export const buttonOf = (row: Element) => row.querySelector<Button>('m-icon-button')
  ?? row.parentElement?.shadowRoot?.querySelector<Button>(`m-icon-button[data-row="${CSS.escape(row.getAttribute('value')!)}"]`) ?? null;
/** The part of the scaffold's pane that scrolls an element. */
export const paneOf = (element: Element): HTMLElement | null => {
  let pane: HTMLElement | null = element.closest<HTMLElement>('[slot="main"]')!.assignedSlot;
  while (pane && pane.scrollHeight <= pane.clientHeight) pane = pane.parentElement;
  return pane;
};
