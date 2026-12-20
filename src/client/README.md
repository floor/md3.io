# src/client

## Entry points (what scripts/build.ts bundles)

- `site.ts` — every page's shell: navigation, theme, search, drawers.
- `playground.ts` — a component's Playground page.
- `preview.ts` — the preview iframe: renders what the playground configures.
- `styles.ts` / `styles-frame.ts` — the Styles pages and their example frames.
- `theme-app.ts` — the Themes page's app.
- `colour-lab.ts` — the Colour Lab.
- `specs.ts` — the Specs pages.
- `playground-material.ts` — the panel of material controls a playground configures with.
- `catalog.ts` — the components overview's cards and their figures.
- `page-lifecycle.ts` — the registry that scopes page scripts to their navigation.

## Folders

- `scenes/` — the preview iframe's per-component scenes, named by the playground's scenario picker.
- `site/` — the site's own pages and parts (navigation, search, home, release, drawers), the
  playground adapters the site binds, and the code-copy and navigation-tabs parts.
- `theme/` — the theme store, sheets and menu.
- `styles/` — the Styles section's helpers (patterns, pen).
- `playground/` — the playground itself: features, rendering, its API.
- `catalog/` — the per-component figures the overview cards draw.
- `colour-lab/`, `theme-app/` — those pages' own modules; `optional-addons/` — stand-ins for add-ons the installed material-addons may lack; `scripts/build.ts` swaps each for the real package entry when the add-on is installed.
