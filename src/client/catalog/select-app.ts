// The apps of the select page (src/server/select-screens.ts): what a choice changes, and the button that uses it.
import { $ } from './app-rows';
import { appear } from './motion';

type Select = HTMLElement & { value: string };
const SEATS: Record<string, string> = { terrace: 'on the terrace', inside: 'inside', bar: 'at the bar' };
const nameOf = (field: Select) => field.querySelector(`[value="${field.value}"]`)?.textContent ?? '';

/** Runs the app of a figure; returns its undo. */
export const runSelectApp = (app: HTMLElement): (() => void) => {
  const stop = new AbortController(), { signal } = stop;
  for (const scene of [import('./scaffold'), import('./list'), import('./app-bar')]) void scene.then(({ define }) => define());
  void import('./icon-button').then(({ define }) => define(app));
  const fields = [...app.querySelectorAll<Select>('m-select')], on = (change: () => void) => { for (const field of fields) field.addEventListener('change', change, { signal }); };
  // A button's text node is changed, not replaced: a press under way keeps its click.
  const button = $(app, '[data-book], [data-print]'), text = button.firstChild as Text;
  if (app.dataset.selectApp === 'booking') {
    const [party, time, seat] = fields as [Select, Select, Select], table = $(app, '[data-table]');
    on(() => { table.textContent = `Tonight at ${time.value} PM, ${party.value} people ${SEATS[seat.value]}`; appear(table); text.data = 'Book'; });
    button.addEventListener('click', () => { text.data = 'Booked'; }, { signal });
  } else {
    const [printer, paper, color, layout] = fields as [Select, Select, Select, Select], page = $(app, '[data-page]'), pdf = () => printer.value === 'pdf';
    on(() => {
      Object.assign(page.dataset, { paper: paper.value, color: color.value, layout: layout.value });
      page.ariaLabel = `Preview: ${[paper, layout, color].map(nameOf).join(', ')}`;
      text.data = pdf() ? 'Save' : 'Print';
    });
    button.addEventListener('click', () => { text.data = pdf() ? 'Saved' : 'Sent'; }, { signal });
  }
  return () => stop.abort();
};
