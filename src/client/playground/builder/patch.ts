// A layout's figure brought from one markup to the next. The two are compared as the server wrote them, not with the live
// figure, whose elements have since added their own attributes: what did not change is not touched, and keeps its state.

/** A child's name among its siblings: its node (a navigation's bar and rail share one), its place, or Back's. */
const nameOf = (child: Element) => `${child.localName} ${child.getAttribute('data-node') ?? child.getAttribute('data-place') ?? (child.hasAttribute('data-scaffold-back') ? 'back' : child.getAttribute('slot') ?? '')}`;
/** What holds others: the app's window, a scaffold, a pane or a rail. */
const holds = (element: Element) => element.matches('.property-app-window, [data-frame], [data-place]');
const copy = (element: Element) => document.importNode(element, true);

export function patch(before: Element, after: Element, live: Element): void {
  if (before.isEqualNode(after)) return;
  if (!holds(after) || before.localName !== after.localName) { live.replaceWith(copy(after)); return; }
  for (const { name } of [...before.attributes]) if (!after.hasAttribute(name)) live.removeAttribute(name);
  for (const { name, value } of [...after.attributes]) if (before.getAttribute(name) !== value) live.setAttribute(name, value);
  const was = new Map([...before.children].map(child => [nameOf(child), child]));
  const there = new Map([...live.children].map(child => [nameOf(child), child]));
  const names = [...after.children].map(nameOf);
  let navigation = false;
  for (const [name] of was) if (!names.includes(name)) { there.get(name)?.remove(); navigation ||= name.startsWith('m-navigation'); }
  // What the drawn scaffold has besides (its page's rules, its first child) is neither's: it stays where it is.
  const ours = (from: Element | null) => { while (from && !was.has(nameOf(from)) && !names.includes(nameOf(from))) from = from.nextElementSibling; return from; };
  let last: Element | null = null;
  for (const child of after.children) {
    const name = nameOf(child), old = was.get(name);
    let now = there.get(name);
    navigation ||= name.startsWith('m-navigation') && !old?.isEqualNode(child);
    if (now && old) {
      // A replaced one leaves its place to the new one.
      const mark = now.previousElementSibling;
      patch(old, child, now);
      if (!now.isConnected) now = (mark ? mark.nextElementSibling : live.firstElementChild)!;
    } else now = copy(child);
    const place: Element | null = ours(last ? last.nextElementSibling : live.firstElementChild);
    if (place !== now) live.insertBefore(now, place);
    last = now;
  }
  // The scaffold looks for its bar and its rail when it is told to choose between them.
  const choice = after.getAttribute('navigation');
  if (navigation && choice !== null) { live.removeAttribute('navigation'); live.setAttribute('navigation', choice); }
}
