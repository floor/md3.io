// The Styles section's pages: the sidebar, the routes and the search index read this list.
export const stylePages = [
  { href: '/styles/workbench/', name: 'Workbench', title: 'Styles', description: 'Shape your own Material: tune the material library’s tokens, watch real components follow, and export one theme.' },
  { href: '/styles/themes/', name: 'Color system', title: 'Color system', description: 'Six source colors, nine styles and three contrast levels: explore light and dark schemes and the tonal palettes they come from.' },
  { href: '/styles/color/', name: 'Color', title: 'Color', description: 'Every color role of the material library in each theme, light and dark, with its CSS variable and contrast.' },
  { href: '/styles/color-lab/', name: 'Colour Lab', title: 'Colour Lab', description: 'Explore runtime colour with a seed or an image, seven variants, light and dark modes, live components, and copyable colour tokens.' },
  { href: '/styles/typography/', name: 'Typography', title: 'Typography', description: 'The 15 roles of the Material 3 type scale as the material library ships them, with live samples.' },
  { href: '/styles/shape/', name: 'Shape', title: 'Shape', description: 'Material 3’s shape system: its principles, the corner radius scale, the 35 shapes of the library and shape morphing.' },
] as const;

/** Styles pages still to come: shown on the overview, disabled. */
export const comingStyles = [
  { name: 'Elevation', summary: 'Shadow levels and tonal surfaces.' },
  { name: 'Motion', summary: 'Easing and duration tokens.' },
  { name: 'States', summary: 'Hover, focus, pressed and dragged layers.' },
  { name: 'Icons', summary: 'Material Symbols in the material library’s components.' },
] as const;
