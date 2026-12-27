// The apps around the text field page's fields in a device stage, each on material's scaffold (2026-12-27): an account to
// create, and an order to check out. The fields are the page's own, written with their code, connected in material's group,
// three at most in one (https://m3.material.io/components/text-fields/guidelines, read 2026-12-27), and in a real form.
// What the forms do is in src/client/catalog/text-app.ts, and in data/scenes as the reader copies it.
import { shapeClip } from 'material/core/shapes';
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';

const app = (name: string, screen: string) => `<div class="property-app property-app--scaffold property-app--${name}" data-text-app="${name}">${screen}</div>`;
const connected = (label: string, fields: readonly string[]) => m('text-field-group', { 'aria-label': label }, fields.join(''));

const signupApp = (fields: readonly string[]) => app('signup', appScreen({ main:
  `<form class="property-account" novalidate><img class="property-account__photo" src="https://picsum.photos/id/1011/480/480" width="480" height="480" alt="" style="clip-path:${shapeClip('cookie9Sided')}">`
  + `<p class="property-account__title">Create your account</p>${connected('Your account', fields)}${m('button', { type: 'submit', variant: 'filled', size: 'm' }, 'Continue')}</form>`
  + `<div class="property-account" data-sent hidden><img class="property-account__photo" src="https://picsum.photos/id/1011/480/480" width="480" height="480" alt="" style="clip-path:${shapeClip('cookie9Sided')}">`
  + `<p class="property-account__title" tabindex="-1">Check your inbox</p><p class="property-account__text">We sent a link to <b data-address></b>. Open it to finish.</p>${m('button', { variant: 'tonal', size: 'm', 'data-back': true }, 'Use another email')}</div>` }));

const ORDER = [[1080, 'Strawberries', '500 g', '€4.50'], [766, 'Coffee beans', '250 g', '€8.90'], [312, 'Forest honey', '350 g', '€6.80']] as const;
const label = (text: string) => `<p class="property-checkout__label" aria-hidden="true">${text}</p>`;
/** On a phone one column, the order a line; where there is room the order beside the fields, which never span a wide window. */
const checkoutApp = ([name, email, street, postcode, city, note]: readonly string[]) => app('checkout', appScreen({ top: appBar('Checkout', ['arrowBack', 'Back to the market']),
  main: `<form class="property-checkout" novalidate><div class="property-checkout__fields">${label('Contact')}${connected('Contact', [name!, email!])}${label('Deliver to')}${connected('Deliver to', [street!, postcode!, city!])}${note}</div>`
    + `<div class="property-checkout__order">${label('Your order')}${m('list', { 'aria-label': 'Your order', selection: 'none' }, ORDER.map(([id, headline, amount, price]) =>
      m('list-item', { headline, 'supporting-text': amount, 'trailing-text': price, 'leading-image': `https://picsum.photos/id/${id}/112/112` })).join(''))}`
    + `<p class="property-checkout__total"><span>3 items, with delivery</span><b>€23.20</b></p>${m('button', { type: 'submit', variant: 'filled', size: 'm' }, 'Place order')}<p class="property-checkout__when" role="status">Tomorrow, between 9 and 11 AM</p></div></form>` }));

export const TEXT_APPS = { signup: signupApp, checkout: checkoutApp };
