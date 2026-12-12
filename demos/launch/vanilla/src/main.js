import 'material/styles/base';
import 'material/elements/css/top-app-bar';
import 'material/elements/css/navigation-rail';
import 'material/elements/css/carousel';
import 'material/elements/css/chips';
import 'material/elements/css/card';
import 'material/elements/css/button';
import 'material/elements/css/icon-button';
import 'material/elements/css/menu';
import 'material/elements/css/fab-menu';
import 'material/elements/css/snackbar';
import 'material/elements/css/loading-indicator';
import 'material/elements/css/progress';
import {
  defineAppBar,
  defineNavigationRail,
  defineCarousel,
  defineChips,
  defineCard,
  defineButton,
  defineIconButton,
  defineMenu,
  defineFabMenu,
  defineSnackbar,
  defineLoadingIndicator,
} from 'material/elements';
import './app.css';
import { icons, nights, places, seeds, shown } from './data.js';
import { applyTheme } from './theme.js';

defineAppBar();
defineNavigationRail();
defineCarousel();
defineChips();
defineCard();
defineButton();
defineIconButton();
defineMenu();
defineFabMenu();
defineSnackbar();
defineLoadingIndicator();

const $ = (selector) => document.querySelector(selector);
const el = (tag, attributes) => {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
};

const state = { seed: 'violet', dark: false, view: 'explore', area: 'coast', sort: '', trip: [], added: [] };

$('m-navigation-rail-item[value=explore]').setAttribute('icon', icons.explore);
$('m-navigation-rail-item[value=trip]').setAttribute('icon', icons.trip);
$('#more').setAttribute('icon', icons.more);
$('#actions').setAttribute('icon', icons.add);
for (const [value, name] of [['surprise', 'surprise'], ['all', 'add'], ['clear', 'clear']]) {
  $(`m-fab-menu-item[value=${value}]`).setAttribute('icon', icons[name]);
}
$('#hero').append(...places.map((p) => el('m-carousel-item', { value: p.id, src: p.image, alt: p.name, title: p.name, description: nights(p) })));
for (const seed of seeds) $(`.seed[value=${seed.id}]`).setAttribute('icon', seed.icon);

function render() {
  const list = shown(state.view, state.area, state.trip, state.sort);
  $('#cards').replaceChildren(...list.map(card));
  $('#empty').hidden = list.length > 0;
  $('#areas').hidden = state.view === 'trip';
  const item = $('m-navigation-rail-item[value=trip]');
  if (state.trip.length) item.setAttribute('badge', state.trip.length);
  else item.removeAttribute('badge');
  for (const button of document.querySelectorAll('.seed')) button.selected = button.getAttribute('value') === state.seed;
  $('#mode').setAttribute('icon', state.dark ? icons.light : icons.dark);
  applyTheme(seeds.find((s) => s.id === state.seed).color, state.dark);
}

function card(place) {
  const added = state.trip.includes(place.id);
  const node = el('m-card', { variant: 'filled', headline: place.name, subhead: nights(place) });
  const image = el('img', { slot: 'media', src: place.image, alt: '' });
  const button = el('m-button', { slot: 'actions', variant: 'tonal', toggle: '' });
  button.toggleAttribute('selected', added);
  button.textContent = added ? 'Added' : 'Add to trip';
  button.addEventListener('click', () => (added ? remove([place.id]) : add([place.id])));
  node.append(image, button);
  return node;
}

function say(message) {
  $('#snackbar').setAttribute('message', message);
  $('#snackbar').show();
}

function add(ids) {
  state.added = ids.filter((id) => !state.trip.includes(id));
  if (!state.added.length) return;
  state.trip = [...state.trip, ...state.added];
  render();
  const name = places.find((p) => p.id === state.added[0]).name;
  say(state.added.length > 1 ? `${state.added.length} places added` : `${name} added to your trip`);
}

function remove(ids) {
  state.trip = state.trip.filter((id) => !ids.includes(id));
  render();
}

function surprise() {
  $('.loading').hidden = false;
  setTimeout(() => {
    $('.loading').hidden = true;
    const open = places.filter((p) => !state.trip.includes(p.id));
    const place = open[Math.floor(Math.random() * open.length)];
    if (!place) return;
    Object.assign(state, { view: 'explore', area: place.area });
    $('#rail').value = 'explore';
    $('#areas').value = place.area;
    add([place.id]);
    $('#hero').goTo(places.indexOf(place));
  }, 1200);
}

$('#rail').addEventListener('change', (e) => { state.view = e.detail.value; render(); });
$('#areas').addEventListener('change', (e) => { state.area = [e.detail.value].flat()[0]; render(); });
$('#snackbar').addEventListener('action', () => remove(state.added));
$('#mode').addEventListener('click', () => { state.dark = !state.dark; render(); });
for (const button of document.querySelectorAll('.seed')) {
  button.addEventListener('click', () => { state.seed = button.getAttribute('value'); render(); });
}
$('#menu').addEventListener('select', (e) => {
  if (e.detail.value === 'violet') state.seed = 'violet';
  else state.sort = e.detail.value;
  render();
});
$('#actions').addEventListener('select', (e) => {
  if (e.detail.value === 'surprise') surprise();
  if (e.detail.value === 'all') add(shown(state.view, state.area, state.trip, state.sort).map((p) => p.id));
  if (e.detail.value === 'clear') remove(state.trip);
});

render();
