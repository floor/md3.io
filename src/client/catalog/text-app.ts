// The apps of the text field page (src/server/text-screens.ts): a form says what is wrong under the field it is about, and
// what it sent. The browser checks the fields: material's are part of their form.
import { $, intoPane } from './app-rows';
import { appear } from './motion';

type Field = HTMLElement & { value: string; name?: string };
const WRONG: Record<string, string> = { name: 'Enter your name', email: 'Enter an email, such as ada@example.com', street: 'Enter a street and a number', postcode: 'Enter 5 digits', city: 'Enter a city' };

/** Runs the app of a figure; returns its undo. */
export const runTextApp = (app: HTMLElement): (() => void) => {
  const stop = new AbortController(), { signal } = stop, form = $<HTMLFormElement>(app, 'form');
  void import('./scaffold').then(({ define }) => define());
  if (app.querySelector('m-list')) for (const scene of [import('./list'), import('./app-bar')]) void scene.then(({ define }) => define());
  void import('./icon-button').then(({ define }) => define(app));
  const fields = [...form.querySelectorAll<Field>('m-text-field')], hints = new Map(fields.map(field => [field, field.getAttribute('supporting-text') ?? '']));
  const say = (field: Field, wrong: boolean) => { field.setAttribute('supporting-text', wrong ? WRONG[field.getAttribute('name')!]! : hints.get(field)!); field.toggleAttribute('error', wrong); };
  form.addEventListener('invalid', event => say(event.target as Field, true), { capture: true, signal });
  // A button's text node is changed, not replaced: a press under way keeps its click.
  const text = $(form, '[type="submit"]').firstChild as Text, sends = text.data;
  const status = app.querySelector<HTMLElement>('[role="status"]'), when = status?.textContent ?? '';
  const tell = (line: string) => { if (!status || status.textContent === line) return; status.textContent = line; appear(status); };
  form.addEventListener('input', event => {
    const field = event.target as Field;
    if (field.matches('[error]:valid')) say(field, false);
    text.data = sends; tell(when);
  }, { signal });
  const sent = app.querySelector<HTMLElement>('[data-sent]');
  const show = (part: HTMLElement, other: HTMLElement) => { other.hidden = true; part.hidden = false; appear(part); };
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.checkValidity()) { const wrong = $(form, '[error]'); wrong.focus({ preventScroll: true }); return intoPane(wrong); }
    if (sent) {
      $(sent, '[data-address]').textContent = fields.at(-1)!.value;
      show(sent, form); $(sent, '[tabindex]').focus({ preventScroll: true });
    } else { text.data = 'Order placed'; tell('Thank you. It comes tomorrow, between 9 and 11 AM'); }
  }, { signal });
  if (sent) $(sent, '[data-back]').addEventListener('click', () => { show(form, sent); fields.at(-1)!.focus({ preventScroll: true }); }, { signal });
  return () => stop.abort();
};
