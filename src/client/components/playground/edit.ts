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
  if (normalize(before.innerHTML) !== normalize(after.innerHTML) && !mapContent(before, after, live)) live.replaceChildren(...after.childNodes);
  return true;
}

/** An element's tags in document order: its structure, which an edit of texts or attributes keeps. */
const skeleton = (element: Element) => [...element.querySelectorAll('*')].map(node => node.localName).join();
/** Its text runs with something in them, in document order. */
const textsOf = (root: Node) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) if (node.textContent!.trim()) texts.push(node as Text);
  return texts;
};

/**
 * An edit that keeps the content's structure, mapped onto the live content, which keeps its own look (the figure
 * is styled and has icons the code leaves out; the owner, 2026-11-28): a changed text goes to the live text that
 * read the same, a changed attribute of a component (m-button) to the same component by order. False when the
 * structure changed, or a change finds no place: the caller then replaces the content.
 */
function mapContent(before: Element, after: Element, live: Element): boolean {
  if (skeleton(before) !== skeleton(after)) return false;
  const was = textsOf(before), now = textsOf(after);
  if (was.length !== now.length) return false;
  const liveTexts = textsOf(live).filter(text => !text.parentElement?.closest('svg'));
  const used = new Set<Text>();
  const changes: [Text, string][] = [];
  for (let index = 0; index < was.length; index++) {
    const from = was[index]!.textContent!.trim(), to = now[index]!.textContent!.trim();
    const target = liveTexts.find(text => !used.has(text) && text.textContent!.trim() === from);
    if (!target) return false;
    used.add(target);
    if (from !== to) changes.push([target, target.textContent!.replace(from, to)]);
  }
  const components = (root: Element) => [...root.querySelectorAll('*')].filter(node => node.localName.includes('-'));
  const beforeParts = components(before), afterParts = components(after);
  const attributeChanges: [Element, Map<string, string>, Map<string, string>][] = [];
  for (let index = 0; index < afterParts.length; index++) {
    const tag = afterParts[index]!.localName;
    const order = afterParts.slice(0, index).filter(node => node.localName === tag).length;
    const target = [...live.querySelectorAll(tag)][order];
    if (!target) return false;
    attributeChanges.push([target, attributesOf(beforeParts[index]!), attributesOf(afterParts[index]!)]);
  }
  for (const [text, value] of changes) text.textContent = value;
  for (const [target, was, now] of attributeChanges) {
    for (const [name, value] of now) if (was.get(name) !== value) target.setAttribute(name, value);
    for (const name of was.keys()) if (!now.has(name)) target.removeAttribute(name);
  }
  return true;
}
