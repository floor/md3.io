// The apps around the selection controls, the slider and the divider at a glance, each on material's scaffold and after
// M3's own figures (their guidelines on https://m3.material.io, captured 2026-12-17): a phone's settings, a bowl's
// additions, a checkout's delivery, a recipe, and a display being set. The controls are the page's own, written with
// their code. What they do is in data/scenes, which the site runs as the reader copies it (src/client/catalog/scene-app.ts).
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';

export const image = (id: number, width: number, height: number, alt: string, rest = ''): string => `<img src="https://picsum.photos/id/${id}/${width}/${height}" alt="${alt}" width="${width}" height="${height}"${rest}>`;
export const label = (text: string): string => `<p class="property-duo__label" aria-hidden="true">${text}</p>`;
/** An app of two parts: one above the other on a phone, side by side on a tablet. */
export const duoApp = (hook: string, top: string, first: string, second: string, rest = ''): string =>
  `<div class="property-app property-app--scaffold property-app--duo${rest}" data-playground-set ${hook}>${appScreen({ top, main: `<div class="property-duo"><div>${first}</div><div>${second}</div></div>` })}</div>`;

/** Settings that act as they are turned (https://m3.material.io/components/switch/guidelines). */
export const switchesApp = ([wifi, bluetooth, airplane, dark, quiet]: readonly string[]): string => {
  const group = (name: string, rows: readonly (string | undefined)[]) => `<div role="group" aria-label="${name}">${label(name)}<div class="property-toggles">${rows.join('')}</div></div>`;
  return duoApp('data-switch-app', appBar('Settings', ['arrowBack', 'Back']), group('Connections', [wifi, bluetooth, airplane]), group('Display and sound', [dark, quiet]));
};

/** What each addition costs, by its label. */
const PRICES: Record<string, string> = { Blueberries: '1.50', Honey: '0.80', Almonds: '1.20', Coconut: '1.00' };
/** Several options of one list under their parent (https://m3.material.io/components/checkbox/guidelines). */
export const bowlApp = ([parent, ...additions]: readonly { markup: string; config: Record<string, unknown> }[]): string => {
  const total = additions.reduce((sum, { config }) => sum + (config.checked ? Number(PRICES[String(config.label)]) : 0), 6);
  return duoApp('data-bowl-app', appBar('Meal options', ['arrowBack', 'Back to the menu']),
    `${image(493, 824, 550, 'A bowl of yoghurt with oats and strawberries', ' class="property-duo__photo"')}<p class="property-duo__title">Breakfast bowl</p><p>€6.00 · Yoghurt, toasted oats, strawberries</p>`,
    `${parent!.markup.replace('<m-checkbox', '<m-checkbox data-parent')}<div class="property-extras">${additions.map(({ markup, config }) => `<div data-price="${PRICES[String(config.label)]}">${markup.replace('<m-checkbox', '<m-checkbox data-child')}<span>€${PRICES[String(config.label)]}</span></div>`).join('')}</div>`
    + `${m('button', { variant: 'filled', size: 'm', 'data-order': true }, `Add to order · €${total.toFixed(2)}`)}<p class="property-duo__said" role="status" data-said></p>`);
};

const ORDER = [[766, 'Coffee beans', '250 g', '€8.90'], [312, 'Forest honey', '350 g', '€6.80'], [1080, 'Strawberries', '500 g', '€4.50'], [627, 'Fresh herbs', 'A bunch', '€2.40']] as const;
/** One of a few, all in view, one chosen as it opens (https://m3.material.io/components/radio-button/guidelines). */
export const deliveryApp = ([place, delivery]: readonly string[]): string => duoApp('data-delivery-app', appBar('Checkout', ['arrowBack', 'Back to the basket']),
  `${label('Ship to')}${place}${label('Delivery')}${delivery}`,
  `${label('Your order')}<div class="property-duo__wide">${m('list', { 'aria-label': 'Your order', selection: 'none' }, ORDER.map(([id, headline, amount, price]) => m('list-item', { headline, 'supporting-text': amount, 'trailing-text': price, 'leading-image': `https://picsum.photos/id/${id}/112/112` })).join(''))}</div>`
  + '<p class="property-duo__line"><span>Delivery</span><span data-fee>€4.00</span></p><p class="property-duo__line property-duo__line--total"><span>Total</span><span data-total>€26.60</span></p>'
  + `${m('button', { variant: 'filled', size: 'm', 'data-pay': true }, 'Pay €26.60')}<p class="property-duo__said" role="status" data-said>Tomorrow, to 12 Harbour Street</p>`);

/** An amount in grams for four, and what it is of. */
const INGREDIENTS = [[600, 'Raspberries'], [120, 'Flour'], [80, 'Cold butter'], [60, 'Brown sugar'], [40, 'Oats']] as const;
const STEPS = ['Heat the oven to 190 °C. Spread the berries in a dish with a spoon of the sugar.', 'Rub the butter into the flour, then mix in the oats and the rest of the sugar.', 'Scatter it over the berries and bake for 35 minutes, until the edges bubble.'];
/** Insets between the lines of one part, a full line between parts, upright between two columns (https://m3.material.io/components/divider/guidelines). */
export const recipeApp = ([inset, full, upright]: readonly string[]): string => {
  const button = (icon: 'add' | 'remove', name: string) => m('icon-button', { variant: 'tonal', size: 's', icon: symbols[icon], 'aria-label': name });
  return `<div class="property-app property-app--scaffold property-app--duo" data-playground-set data-recipe-app>${appScreen({ top: appBar('Raspberry crumble', ['arrowBack', 'All recipes']), main:
    `<div class="property-duo property-duo--recipe">${image(429, 824, 330, 'A bowl of fresh raspberries', ' class="property-duo__photo"')}<div><div class="property-serves"><span role="status">For <b data-serves>4</b> people</span>${button('remove', 'Fewer people')}${button('add', 'More people')}</div>`
    + `${INGREDIENTS.map(([amount, name]) => `<p class="property-step"><b data-amount="${amount}">${amount} g</b><span>${name}</span></p>`).join(inset)}</div>`
    + `${full}${upright}<div>${label('Method')}${STEPS.map((step, at) => `<p class="property-step"><b>${at + 1}</b><span>${step}</span></p>`).join(inset)}</div></div>` })}</div>`;
};

const EPISODES = [
  ['Today', [[58, 'The lighthouse keeper', 'Slow mornings · 45 min'], [1015, 'A week on the lake', 'Field notes · 32 min'], [1060, 'Behind the bar', 'First cup · 24 min']]],
  ['Later this week', [[312, 'The honey season', 'Field notes · 28 min'], [999, 'A tart, slowly', 'Sunday table · 37 min']]],
] as const;
/** What to listen to next: a list for each day, its own insets between the episodes, and a full line between days. */
export const queueApp = ([full]: readonly string[]): string => `<div class="property-app property-app--scaffold property-queue" data-playground-set data-queue-app>${appScreen({ top: appBar('Up next', ['arrowBack', 'Back to the shows'], [['search', 'Search']]),
  main: EPISODES.map(([day, episodes]) => `<p class="property-queue__day" aria-hidden="true">${day}</p>${m('list', { 'aria-label': day, selection: 'none' }, episodes.map(([photo, title, about]) =>
    m('list-item', { headline: title, 'supporting-text': about, 'leading-image': `https://picsum.photos/id/${photo}/112/112` }, m('icon-button', { slot: 'trailing', icon: symbols.playCircle, 'aria-label': `Play ${title}`, 'data-play': title })))
    .join(m('list-item', { kind: 'divider', inset: true })))}`).join(full) })}</div>`;

/** Values that show as they move (https://m3.material.io/components/sliders/guidelines). */
export const displayApp = ([brightness, size, warmth]: readonly string[]): string => duoApp('data-display-app', appBar('Display', ['arrowBack', 'Settings']),
  `<div class="property-preview">${image(1015, 824, 330, 'A river between green cliffs')}<div data-sample><b>Ada Vale</b><span>The boat is ours from ten until four. Shall we meet at the pier?</span></div></div>`,
  ([['Brightness', brightness, '80%'], ['Text size', size, 'Default'], ['Night light', warmth, 'Off']] as const).map(([name, slider, value]) => `<div><p class="property-duo__line"><span>${name}</span><span data-value>${value}</span></p>${slider}</div>`).join(''));
