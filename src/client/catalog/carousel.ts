// The carousel card (and a component page's hero): the factory, so it can scroll freely, and loops (the owner, 2026-12-05).
// <m-carousel> takes no snap attribute (material 3.16.4), and snapping is on by default.
import '../carousel-engine';
import 'material/elements/css/carousel';
import createCarousel from 'material/components/carousel';
import { defineCarousel, registerStyles } from 'material/elements';
import { carouselPlaces, picsum } from '../../shared/carousel-places';
import { localCatalogPhotoUrl } from './photo';
import { surface } from './surface';

const slides = () => carouselPlaces.map(place => ({ image: localCatalogPhotoUrl(picsum(place.id)), alt: `${place.title}, ${place.location}`, title: place.title, description: place.location }));

registerStyles({
  'catalog-carousel': '.mtrl-carousel__content>*{pointer-events:inherit}',
});

export const define = (visual?: Element): void => {
  surface('md3-catalog-carousel', ['carousel', 'catalog-carousel'], () => {
    const carousel = createCarousel({ ariaLabel: 'Places to explore', itemWidth: 200, gap: 8, cornerRadius: 28, snap: false, loop: true, slides: slides() });
    return { element: carousel.element, destroy: () => carousel.destroy() };
  });
  // The Overview's playgrounds: the element itself.
  defineCarousel();
  // The header's saved places, the visitor's lists under the carousel; At a glance's button to show them all.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  if (visual?.querySelector('m-button')) void import('./button').then(scene => scene.define(visual));
};
