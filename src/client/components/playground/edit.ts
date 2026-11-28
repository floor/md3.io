// A playground's edited code, applied to its live component (the owner, 2026-11-28: the code can be edited; the
// preview shows the Web Components code's edits). Only what the edit changed is applied, by comparing it with the
// code as served: an attribute changed, added or removed, or the content rewritten. What the edit leaves alone (the
// playground's own state on the element: open, expanded, its data-playground-* wiring) stays as it is.

/** The markup's first element, parsed inert; null when it holds none. Scripts and inline handlers are dropped. */
function parse(markup: string): Element | null {
  const template = document.createElement('template');
  template.innerHTML = markup;
  for (const script of template.content.querySelectorAll('script')) script.remove();
  for (const element of template.content.querySelectorAll('*')) {
    for (const { name } of [...element.attributes]) if (/^on/i.test(name)) element.removeAttribute(name);
  }
  return template.content.firstElementChild;
}

const attributesOf = (element: Element) => new Map([...element.attributes].map(({ name, value }) => [name, value]));
const normalize = (markup: string) => markup.replace(/>\s+</g, '><').trim();

/**
 * Applies an edit of an element's markup to the live element it describes, found in `root` by its tag. Returns
 * whether anything was applied (false when the edit names another element, or changes nothing).
 */
export function applyEdit(root: Element, original: string, edited: string): boolean {
  if (normalize(original) === normalize(edited)) return false;
  const before = parse(original);
  const after = parse(edited);
  if (!before || !after || before.localName !== after.localName) return false;
  const live = root.querySelector(after.localName);
  if (!live) return false;
  const was = attributesOf(before);
  const now = attributesOf(after);
  for (const [name, value] of now) if (was.get(name) !== value) live.setAttribute(name, value);
  for (const name of was.keys()) if (!now.has(name)) live.removeAttribute(name);
  if (normalize(before.innerHTML) !== normalize(after.innerHTML)) live.replaceChildren(...after.childNodes);
  return true;
}
