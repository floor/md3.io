// Every carousel on the site scrolls with material's windowed engine (the owner, 2026-12-02):
// it moves the strip itself and keeps only the slides near the position in the page.
// A component default, so the factories and <m-carousel> both take it; imported first by the
// bundles that build carousels (catalog/carousel.ts, preview.ts).
import { setComponentDefaults } from 'material/core';
import { windowedEngine } from 'material/components/carousel/windowed-engine';

setComponentDefaults('carousel', { engine: windowedEngine });
