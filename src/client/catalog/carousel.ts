// The overview's carousel card: the factory, so it can scroll freely, and loops (the owner, 2026-12-05). It has no
// padding: its photos meet the card's edges (the owner, 2026-12-21).
// <m-carousel> takes no snap attribute (material 3.16.4), and snapping is on by default.
import './carousel-engine';
import 'material/elements/css/carousel';
import createCarousel from 'material/components/carousel';
import { defineCarousel } from 'material/elements';
import { carouselPlaces, picsum } from '../../shared/carousel-places';
import { localCatalogPhotoUrl } from './photo';
import { surface } from './surface';

const slides = () => carouselPlaces.map(place => ({ image: localCatalogPhotoUrl(picsum(place.id)), alt: `${place.title}, ${place.location}`, title: place.title, description: place.location }));

export const define = (visual?: Element): void | (() => void) => {
  surface('md3-catalog-carousel', ['carousel'], () => {
    const carousel = createCarousel({ ariaLabel: 'Places to explore', itemWidth: 200, gap: 8, padding: 0, cornerRadius: 28, snap: false, loop: true, slides: slides() });
    return { element: carousel.element, destroy: () => carousel.destroy() };
  });
  // The Overview's playgrounds: the element itself.
  defineCarousel();
  // The header's saved places, the visitor's lists under the carousel; At a glance's button to show them all.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  if (visual?.querySelector('m-button')) void import('./button').then(scene => scene.define(visual));
  const app = visual?.querySelector('.property-app--carousel'), carousel = app?.querySelector<HTMLElement>('m-carousel');
  if (!app || !carousel) return;
  void import('./scaffold').then(scene => scene.define());
  void import('./app-bar').then(scene => scene.define());
  void import('./icon-button').then(scene => scene.define(visual));
  // Drawn on the server at the phone's width; from here, as wide as its pane, whatever the device.
  carousel.style.width = '';
  const button = app.querySelector<HTMLElement>('[data-show-all]'), all = app.querySelector<HTMLElement>('[data-all-photos]');
  if (!button || !all) return;
  const more = button.textContent!, less = button.dataset.showAll!;
  const toggle = () => {
    all.hidden = !all.hidden;
    carousel.hidden = !all.hidden;
    button.textContent = all.hidden ? more : less;
    button.setAttribute('aria-expanded', String(!all.hidden));
  };
  button.addEventListener('click', toggle);
  return () => button.removeEventListener('click', toggle);
};
