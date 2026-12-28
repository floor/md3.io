// The apps around the buttons and the card at a glance, each on material's scaffold and after M3's own figures (their
// guidelines on https://m3.material.io, captured 2026-12-17): a request for money, a video call, a player, an invitation
// and saved places. The components are the page's own, written with their code. What they do is in data/scenes, which the
// site runs as the reader copies it (src/client/catalog/scene-app.ts).
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';
import { duoApp, image, label } from './control-screens';
import { TRACKS } from './tooltip-screens';

const ACTIVITY = [['Train tickets', '2 December', '−€38.00'], ['Birthday gift', '21 November', '+€15.00'], ['Lunch', '14 November', '−€11.50']] as const;
/** One main action, and quieter ones beside it (https://m3.material.io/components/buttons/guidelines). */
export const requestApp = ([decline, later, pay]: readonly string[]): string => duoApp('data-request-app', appBar('Requests', ['arrowBack', 'Back']),
  `<div class="property-request">${image(1005, 240, 240, 'Sam Holt, on a beach')}<p class="property-duo__title">Sam Holt</p><p>Dinner on Friday, your half. Thank you for driving!</p><p class="property-request__sum">€24.60</p>`
  + `<div class="property-request__actions" data-state="asked">${decline}${later}${pay}</div><div class="property-request__actions" data-state="answered" hidden><p role="status" tabindex="-1" data-said></p>${m('button', { variant: 'text', 'data-undo': true }, 'Undo')}</div></div>`,
  `${label('You and Sam')}${m('list', { 'aria-label': 'You and Sam', selection: 'none' }, ACTIVITY.map(([headline, date, sum]) => m('list-item', { headline, 'supporting-text': date, 'trailing-text': sum })).join(''))}`, ' property-app--request');

/** A call's controls, side by side in one group (https://m3.material.io/components/button-groups/guidelines). */
export const callApp = (controls: string): string => `<div class="property-app property-app--scaffold property-app--call" data-playground-set data-call-app>${appScreen({ main:
  `<div class="property-video">${image(64, 800, 960, 'Thea Lind, outdoors, in sunglasses')}<div class="property-video__top"><b>Thea Lind</b><span data-lasted>12:41</span></div>`
  + `<div class="property-video__me"><span data-state="camera">${image(1027, 240, 240, 'You')}</span><span data-state="off" hidden>Camera off</span></div>`
  + `<div class="property-video__bar"><p role="status" data-said></p><div data-on-call>${controls}${m('icon-button', { variant: 'filled', size: 'm', width: 'wide', icon: symbols.callEnd, 'aria-label': 'Leave the call' })}</div>${m('button', { variant: 'filled', size: 'm', 'data-rejoin': true, hidden: true }, 'Rejoin')}</div></div>` })}</div>`;

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
/** Actions an icon says well enough (https://m3.material.io/components/icon-buttons/guidelines). */
export const listenApp = ([like, ...controls]: readonly string[]): string => {
  const [track] = TRACKS;
  return duoApp(`data-tracks="${JSON.stringify(TRACKS).replaceAll('"', '&quot;')}"`, appBar('Evening mix'),
    `<img data-player="cover" class="property-listen__cover" src="${track.cover}" width="320" height="320" alt="${track.alt}">`,
    `<div class="property-listen"><div class="property-listen__track"><div><strong data-player="title">${track.title}</strong><span data-player="artist">${track.artist}</span></div>${like}</div>`
    + `<div>${m('slider', { value: 72, min: 0, max: track.length, size: 'XS', 'aria-label': 'Position' })}<div class="property-player__times"><span data-player="time">1:12</span><span data-player="total">${clock(track.length)}</span></div></div>`
    + `<div class="property-listen__controls">${controls.join('')}</div></div></div><div class="property-duo__wide">${label('Up next')}${m('list', { 'aria-label': 'Evening mix', selection: 'single', value: '0', 'data-queue': true }, TRACKS.map(({ title, artist, length, cover }, at) => m('list-item', { value: String(at), headline: title, 'supporting-text': artist, 'trailing-text': clock(length), 'leading-image': cover.replace('/320/320', '/112/112'), ...(at ? {} : { selected: true }) })).join(''))}`, ' property-app--listen');
};

const DETAILS = [['calendarToday', 'Thursday 14 January', '14:00 to 15:00'], ['nearMe', 'The Old Mill, room 3', 'Or on video, from anywhere'], ['groups', '6 guests', '3 going, 1 not, 2 have not answered']] as const;
/** One answer, and the ways to give it (https://m3.material.io/components/split-button/guidelines). */
export const inviteApp = (yes: string): string => duoApp('data-invite-app', appBar('Invitation', ['arrowBack', 'Back to the inbox'], [['moreVert', 'More options']]),
  `<p class="property-duo__title">Design review</p>${m('list', { 'aria-label': 'Details', selection: 'none' }, DETAILS.map(([icon, headline, text]) => m('list-item', { headline, 'supporting-text': text, 'leading-icon': symbols[icon] })).join(''))}`,
  `<p>Hi everyone, we look at the new checkout together and choose what ships first. Bring one thing you would remove.</p><p>Rosa</p><div class="property-invite"><p role="status" data-said>Going?</p><div>${yes}${m('button', { variant: 'tonal' }, 'No')}${m('button', { variant: 'tonal' }, 'Maybe')}</div></div>`, ' property-app--invite');

/** An album, by its card's title: its name, its artist and its songs. */
const ALBUMS: Record<string, readonly [title: string, artist: string, songs: readonly (readonly [string, number])[]]> = {
  'Listen to Glass Souls': ['Glass Souls’ Biggest Hits', 'Glass Souls', [['Fragile', 214], ['Paper Moons', 242], ['Northern Line', 178], ['All the Balloons', 311], ['Slow Daylight', 227]]],
  'Side B': ['Side B', 'The Needles', [['Run-in', 96], ['Dust and Static', 251], ['Forty-five', 203], ['Lift', 188]]],
  'Night Drive': ['Night Drive', 'Marlow Grey', [['Toll Road', 236], ['Last Exit', 199], ['Sodium Lights', 274], ['Home by Four', 305]]],
  'Golden Field': ['Golden Field', 'June Harper', [['Long Grass', 221], ['Half Past August', 258], ['Barley', 173], ['Stay a While', 290]]],
  'Star Trails': ['Star Trails', 'Aster', [['Polaris', 312], ['Slow Rotation', 401], ['First Light', 247], ['Dew Point', 219]]],
};
type CardItem = { markup: string; config: Record<string, unknown> };
/** A card that grows into what it is about (https://m3.material.io/components/cards/guidelines, Expanding). */
export const albumsApp = (cards: readonly CardItem[]): string => {
  const album = ({ config }: CardItem) => {
    const [title, artist, songs] = ALBUMS[(config.header as { title: string }).title]!, { src, alt } = config.media as { src: string; alt: string };
    return `<div class="property-record" data-record hidden><img src="${src}" alt="${alt}" width="824" height="550"><div class="property-record__about" data-fades><div class="property-record__head"><p>${title}</p>`
      + `${m('icon-button', { variant: 'tonal', size: 'm', shape: 'square', toggle: true, selected: true, icon: symbols.heart, 'selected-icon': symbols.heartFill, 'aria-label': 'Like' })}`
      + `${m('icon-button', { variant: 'filled', size: 'm', width: 'wide', toggle: true, icon: symbols.playArrowFill, 'selected-icon': symbols.pauseFill, 'aria-label': 'Play', 'data-listen': true })}</div>`
      + `${m('list', { 'aria-label': title, selection: 'single' }, songs.map(([headline, length], at) => m('list-item', { value: String(at), headline, 'supporting-text': artist, 'trailing-text': clock(length) })).join(''))}</div></div>`;
  };
  const [first, ...others] = cards.map(card => card.markup);
  return `<div class="property-app property-app--scaffold property-app--edge" data-playground-set data-grow-app>${appScreen({ top: appBar('Welcome back', undefined, [['menu', 'Menu']]),
    main: `<div class="property-records">${first}<p class="property-records__label">Recommended for you</p><div class="property-records__row">${others.join('')}</div></div>` })}`
    + `<div class="property-records__page" data-album-page hidden>${appScreen({ main: cards.map(album).join('') })}<div class="property-records__back" data-fades>${m('icon-button', { icon: symbols.arrowBack, 'aria-label': 'Back', 'data-back': true })}</div></div></div>`;
};
