// The apps around the pickers (src/server/picker-screens.ts): what opens a picker, and what the time or the dates it gives
// change in the app. The picker itself, over the app or in its page, is in surface.ts.
import { PICK, PICKER_OPEN, type Picked } from './surface';

type Valued = HTMLElement & { value: string | null };

const clock = (time: string): string => {
  const [hours, minutes] = time.split(':').map(Number);
  return `${hours! % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours! < 12 ? 'AM' : 'PM'}`;
};
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const repeats = (days: string[]): string => {
  const chosen = days.join();
  if (!chosen) return 'Rings once';
  if (days.length === 7) return 'Rings every day';
  if (chosen === DAYS.slice(0, 5).join()) return 'Rings on weekdays';
  return chosen === DAYS.slice(5).join() ? 'Rings on weekends' : `Rings on ${days.join(', ')}`;
};
const short = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const DAY = 24 * 60 * 60 * 1000;

export const runPickerApp = (visual?: Element): void | (() => void) => {
  const app = visual?.querySelector<HTMLElement>('[data-picker-app]'), figure = app?.querySelector<HTMLElement>('[data-picker]');
  if (!app || !figure) return;
  void import('./scaffold').then(scene => scene.define());
  void import('./app-bar').then(scene => scene.define());
  void import('./icon-button').then(scene => scene.define(visual));
  void import('./list').then(scene => scene.define());
  if (app.querySelector('m-switch')) void import('./switch').then(scene => scene.define());
  if (app.querySelector('m-fab')) void import('./fab').then(scene => scene.define());
  if (app.querySelector('m-button-group')) void import('./button-group').then(scene => scene.define());
  if (app.querySelector('m-text-field')) void import('./text-field').then(scene => scene.define());
  const stop = new AbortController(), { signal } = stop;
  const part = (name: string) => app.querySelector<HTMLElement>(`[data-picker-${name}]`);
  const open = (value?: string) => figure.dispatchEvent(new CustomEvent(PICKER_OPEN, { detail: value }));

  // The row a picker was opened from: its list says which, and a row that opens something is not a choice that stays.
  let row: HTMLElement | undefined;
  app.addEventListener('activate', event => {
    const list = (event.target as Element).closest<Valued>('m-list');
    const pressed = [...list?.children ?? []].find(child => child.getAttribute('value') === (event as CustomEvent<{ value: string }>).detail?.value) as HTMLElement | undefined;
    if (!list || !pressed?.hasAttribute('data-opens-picker')) return;
    list.value = null;
    row = pressed;
    open(pressed.dataset.time);
  }, { signal });

  const alarms = part('alarms'), added = app.querySelector<HTMLTemplateElement>('template[data-picker-new]')?.content.firstElementChild;
  let made = 0;
  part('add')?.addEventListener('click', () => { row = undefined; open('08:00'); }, { signal });
  const setAlarm = (time: string) => {
    const alarm = row ?? added?.cloneNode(true) as HTMLElement;
    if (!row) alarm.setAttribute('value', `new-${++made}`);
    alarm.dataset.time = time;
    alarm.setAttribute('headline', clock(time));
    if (!row) alarms!.append(alarm);
  };

  // The alarm edited in its page: its line follows the time and the days.
  const days = part('days'), rings = part('rings');
  let time = figure.dataset.picker!, chosen = DAYS.slice(0, 5);
  const ring = () => { rings!.textContent = `${repeats(chosen)} at ${clock(time)}`; };
  days?.addEventListener('change', event => {
    const values = (event as CustomEvent<{ value?: string[] }>).detail?.value ?? [];
    chosen = DAYS.filter(day => values.includes(day));
    ring();
  }, { signal });

  const setStay = (start: Date, end: Date | null) => {
    const nights = Math.max(1, Math.round(((end ?? start).getTime() - start.getTime()) / DAY));
    const leave = new Date(start.getFullYear(), start.getMonth(), start.getDate() + nights);
    const price = Number(app.dataset.night), fee = Number(app.dataset.fee), said = `${nights} ${nights === 1 ? 'night' : 'nights'}`;
    part('dates')!.setAttribute('supporting-text', `${short(start)} – ${short(leave)}, ${said}`);
    part('nights')!.setAttribute('headline', `€${price} × ${said}`);
    part('nights')!.setAttribute('trailing-text', `€${price * nights}`);
    part('total')!.setAttribute('trailing-text', `€${price * nights + fee}`);
  };

  figure.addEventListener(PICK, event => {
    const { value, end } = (event as CustomEvent<Picked>).detail;
    if (typeof value === 'string') {
      if (alarms) setAlarm(value); else { time = value; ring(); }
    } else if (part('nights')) setStay(value, end ?? null);
    else part('birthday')?.setAttribute('supporting-text', value.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }));
  }, { signal });
  return () => stop.abort();
};
