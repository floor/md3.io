// Music, from assets/playground/music.json: a feed of albums, the decades that filter it, what is playing, and the app they
// make. A page takes what its component needs: a module alone, or the app. What a press does is data/scenes/play-albums.js.
import { symbols } from '../../shared/icons';
import { escape, m } from '../../shared/markup';
import { MUSIC, type Album, type Rows } from '../from-data';
import { navigationOf, windowApp, type AppNavigation, type AppSettings } from './window';

/** The albums, a card each, titled under the app bar's own title: pressed, one plays. */
export const albumCards = (rows: Rows) => rows(MUSIC, field => m('card', { variant: 'filled', clickable: true, headline: field('title'), subhead: field('artist'), 'heading-level': 2 }, `<img slot="media" src="${field('cover')}" alt="">`));

const decadeOf = ({ year }: Album) => `${String(year).slice(0, 3)}0s`;
/** The decades the albums are from, one chosen at a time, or none for them all. */
export const albumDecades = () => m('chips', { selection: 'single', 'aria-label': 'Decades' }, [...new Set(MUSIC.entries.map(decadeOf))].sort().map(decade => m('chip', { variant: 'filter', value: decade }, decade)).join(''));

/** What is playing: its cover, its song, and its buttons; in the code the script writes it. */
export const albumPlayer = (album?: Album) => `<img ${album ? `src="${album.cover}" data-photo-changes ` : ''}alt="" width="48" height="48" data-player-cover>`
  + `<p class="scaffold-player__song"><strong data-player-song>${escape(album?.songs[0]!.title ?? '')}</strong><span data-player-artist>${escape(album?.artist ?? '')}</span></p>`
  + m('icon-button', { variant: 'filled', toggle: true, icon: symbols.playArrow, 'selected-icon': symbols.pauseFill, 'aria-label': 'Play', 'data-player-play': true })
  + m('icon-button', { icon: symbols.skipNext, 'aria-label': 'Next song', 'data-player-next': true });

const NAVIGATION: AppNavigation = { destinations: [['home', 'Home', 'home'], ['library', 'Library', 'libraryMusic'], ['podcasts', 'Podcasts', 'podcasts']], action: ['New playlist', 'playlistAdd'] };
/** The music app: its albums in a feed, which has more columns the wider it is, and what is playing under them. */
export const musicApp = ({ navigation = 'auto', width }: AppSettings) => windowApp('data-music-app',
  { layout: 'feed', ...(navigation === 'auto' ? { navigation } : {}), 'pane-bars': 'feed-top feed-bottom', 'feed-label': 'Albums' },
  (rows, inCode) => navigationOf(navigation, NAVIGATION, inCode ? undefined : width)
    + m('app-bar', { slot: 'feed-top', headline: 'Music', 'no-scroll': true }, m('icon-button', { slot: 'trailing', icon: symbols.search, 'aria-label': 'Search' }))
    + `<div slot="feed" class="scaffold-pane scaffold-music">${albumDecades()}<div class="scaffold-music__albums">${albumCards(rows)}</div></div>`
    + `<div slot="feed-bottom" class="scaffold-player">${albumPlayer(inCode ? undefined : MUSIC.entries[0])}</div>`);
