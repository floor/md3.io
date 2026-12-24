// The patterns (the owner, 2026-12-19; not only for headers, as named at first): an overview and a page per group, each group in subgroups, each
// subgroup in variations, to choose a header, a card's media or a background from. Styles pages: hidden with Styles, out of search. The tiles are drawn
// by the page's own script from the data attributes shown under each: src/client/patterns/3d.ts (3D),
// src/client/patterns/shapes.ts (M3 shapes) and src/client/patterns/waves.ts (Layers).
import { docCard } from './catalog';
import { highlightCode } from './content';
import { controlsScript, renderPlaygrounds, type PlaygroundControl, type PlaygroundControls } from '../client/playground/render';
import { patternSvg } from '../client/patterns/svg';
import { SIXTIES, sixtiesRepeats } from '../client/patterns/sixties';

const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
type Attributes = Record<string, string>;
type Variation = { name: string; attributes: Attributes };
// `repeats`: the kind is one tile repeated, seamless at any size, so it can fill a background of any size.
type Subgroup = { id: string; title: string; summary: string; base: Attributes; variations: Variation[]; repeats?: boolean };
type Group = { slug: string; title: string; summary: string; sample: Attributes; subgroups: Subgroup[] };

const PRIMARY = 'primary,primary-container,inverse-primary';
const TERTIARY = 'tertiary,tertiary-container,secondary-container';
const CONTAINERS = 'primary-container,secondary-container,tertiary-container';
const ACCENTS = 'primary,secondary,tertiary';

const scene = (id: string, title: string, summary: string): Subgroup => ({ id, title, summary, base: { shape: id }, variations: [
  { name: 'Containers', attributes: {} },
  { name: 'Accents', attributes: { roles: ACCENTS } },
  { name: 'Primary', attributes: { roles: PRIMARY } },
  { name: 'Tertiary', attributes: { roles: TERTIARY } },
  { name: 'Colorful, violet', attributes: { colors: 'colorful', palette: 'violet' } },
  { name: 'Colorful, green', attributes: { colors: 'colorful', palette: 'green' } },
  { name: 'Colorful, orange', attributes: { colors: 'colorful', palette: 'orange' } },
  { name: 'Colorful, blue', attributes: { colors: 'colorful', palette: 'blue' } },
] });
// The sculptures: the theme's containers or its primary, then six colour sets, two of them black and white.
const sculpture = (id: string, title: string, summary: string): Subgroup => ({ id, title, summary, base: { shape: id }, variations: [
  { name: 'Containers', attributes: {} },
  { name: 'Primary', attributes: { roles: PRIMARY } },
  { name: 'Colorful, violet', attributes: { colors: 'colorful', palette: 'violet' } },
  { name: 'Colorful, orange', attributes: { colors: 'colorful', palette: 'orange' } },
  { name: 'Colorful, blue', attributes: { colors: 'colorful', palette: 'blue' } },
  { name: 'Colorful, green', attributes: { colors: 'colorful', palette: 'green' } },
  { name: 'Black', attributes: { colors: 'colorful', palette: 'black' } },
  { name: 'White', attributes: { colors: 'colorful', palette: 'white' } },
] });
const layout = (id: string, title: string, summary: string, base: Attributes, dense: Variation): Subgroup => ({ id, title, summary, base: { shape: 'shapes', ...base }, variations: [
  { name: 'Default', attributes: {} },
  dense,
  { name: 'Primary', attributes: { roles: PRIMARY } },
  { name: 'Tertiary', attributes: { roles: TERTIARY } },
  { name: 'Containers', attributes: { roles: CONTAINERS } },
  { name: 'Accents', attributes: { roles: ACCENTS } },
] });
const layer = (id: string, summary: string): Subgroup => ({ id, title: id[0]!.toUpperCase() + id.slice(1), summary, base: { shape: id }, variations: [
  { name: 'Default', attributes: {} },
  { name: 'Calm', attributes: { waves: '4', points: '3-5', amplitude: '16-32' } },
  { name: 'Busy', attributes: { waves: '11', points: '6-10', amplitude: '48-96' } },
  { name: 'Gradient', attributes: { gradient: 'on' } },
  { name: 'Primary', attributes: { roles: PRIMARY, depth: '2' } },
  { name: 'Tertiary, light', attributes: { roles: 'tertiary-container,secondary-container,surface-container-highest', depth: '1' } },
] });

const m3 = (id: string, title: string, summary: string): Subgroup => ({ id, title, summary, base: { shape: id }, variations: [
  { name: 'Theme, primary field', attributes: { palette: 'a' } },
  { name: 'Theme, dark field', attributes: { palette: 'c' } },
  { name: 'Colorful, violet', attributes: { colors: 'colorful', palette: 'violet' } },
  { name: 'Colorful, chartreuse', attributes: { colors: 'colorful', palette: 'chartreuse' } },
  { name: 'Colorful, coral', attributes: { colors: 'colorful', palette: 'coral' } },
  { name: 'Colorful, pink', attributes: { colors: 'colorful', palette: 'pink' } },
  { name: 'Colorful, green', attributes: { colors: 'colorful', palette: 'green' } },
  { name: 'Colorful, orange', attributes: { colors: 'colorful', palette: 'orange' } },
  { name: 'Colorful, blue', attributes: { colors: 'colorful', palette: 'blue' } },
] });

// The Sixties kinds (the owner, 2026-12-23): each in its own period palette first, then the others, the theme's roles
// and one bold set (src/client/patterns/sixties.ts). Those that repeat are marked (the owner: "mark the one that can be
// repeated").
const sixties = (id: string, title: string, summary: string): Subgroup => ({ id, title, summary, base: { shape: id }, repeats: sixtiesRepeats(id), variations: [
  { name: 'Its own colours', attributes: {} },
  { name: 'Sunset', attributes: { palette: 'sunset' } },
  { name: 'Seaside', attributes: { palette: 'seaside' } },
  { name: 'Groovy', attributes: { palette: 'groovy' } },
  { name: 'Pastel', attributes: { palette: 'pastel' } },
  { name: 'Tangerine', attributes: { palette: 'tangerine' } },
  { name: 'Theme, primary field', attributes: { palette: 'a' } },
  { name: 'Theme, dark field', attributes: { palette: 'c' } },
  { name: 'Colorful, violet', attributes: { colors: 'colorful', palette: 'violet' } },
] });

// The Sixties pattern a section's header draws, in the kind's own colours (the owner, 2026-12-23: one for each Styles
// section, then Boxes for the Components and their pages, Mesh for the Core and Liquid for the Blog). A section's
// pages share it; a page outside these keeps its usual pattern.
const SECTION_ART: readonly [string, string][] = [
  ['/core/', 'mesh'],
  ['/blog/', 'liquid'],
  ['/components/', 'boxes'],
  ['/styles/themes/', 'groove'],
  ['/styles/typography/', 'brackets'],
  ['/styles/shape/', 'clover'],
  ['/styles/patterns/', 'hex'],
  ['/styles/stylesheets/', 'strips'],
  ['/styles/custom-properties/', 'strips'],
  ['/styles/tailwind/', 'strips'],
];
/** The pattern a page's header draws: its section's Sixties kind, or undefined for the page's usual one. */
export const sectionArt = (path: string): string | undefined =>
  path === '/styles/' ? 'loops' : SECTION_ART.find(([prefix]) => path.startsWith(prefix))?.[1];
// Every section's header in pastels, zoomed out to a third (the owner, 2026-12-24: "adapt all the header and use pastel
// color and scale 0.33"). One drawn once, as Liquid, cannot zoom out and stays at 1×, its least.
const SECTION_LOOK = ' data-palette="pastel" data-scale="0.33"';
/** A header's attributes for its section's look, after its data-shape: empty for a kind outside the Sixties. */
export const sectionLook = (art: string | undefined): string => art && (SIXTIES as readonly string[]).includes(art) ? SECTION_LOOK : '';

export const PATTERN_GROUPS: Group[] = [
  { slug: 'm3', title: 'M3 Design', summary: 'Bold, flat compositions after the headers of Material Design 3\'s own site: a field and two or three strong forms.', sample: { shape: 'focus', colors: 'colorful', palette: 'violet' }, subgroups: [
    m3('meet', 'Meet', 'Two large forms meeting, a narrow gap between them.'),
    m3('arrows', 'Arrows', 'A bold motif repeated in rows, the next row shifted.'),
    m3('flow', 'Flow', 'One broad band winding across the field.'),
    m3('focus', 'Focus', 'One large shape at the centre, the field\'s corners cut.'),
    m3('collage', 'Collage', 'Large shapes side by side, none over another, the outer ones cut by the edges.'),
    m3('pods', 'Pods', 'Rounded capsules in tilted rows, each holding a round seed at one end.'),
    m3('stroke', 'Stroke', 'One thick gesture across the field, a dot at its end.'),
    m3('nest', 'Nest', 'One large rounded form holding an egg, a leaf and a dot at its edges.'),
    m3('cluster', 'Cluster', 'Five of material\'s shapes heaped together, each its own colour.'),
    m3('splash', 'Splash', 'A broad wavy blob holding a four-armed one, round forms in the corners.'),
    m3('spine', 'Spine', 'A column of round-ended lobes down the middle, the two sides out of step.'),
    m3('bloom', 'Bloom', 'A rounded square holding a flower, between two half ovals.'),
    m3('valley', 'Valley', 'An egg resting in a steep valley.'),
    m3('drop', 'Drop', 'Two broad shoulders under a thin stem that reaches the top.'),
    m3('split', 'Split', 'Two halves: a tall oval, and a vase between two knobs.'),
    m3('beads', 'Beads', 'Three large lobes pinched together, then a string of small beads.'),
  ] },
  { slug: 'sixties', title: 'Sixties', summary: 'Our own patterns in the manner of the sixties and seventies: loops, lava, bands, tiles, stars, brackets, hexagons, zigzags, strips, paisleys, serpents, onions and frames, in the period\'s colours or the theme\'s. Those marked Repeats are one tile, seamless at any size.', sample: { shape: 'loops' }, subgroups: [
    sixties('loops', 'Loops', 'Rings in columns, each a figure nine: its right half runs down to the next ring, its left half up to the last.'),
    sixties('lava', 'Lava', 'Columns of beads, each out of step with the next, an even gap between them.'),
    sixties('liquid', 'Liquid', 'Bands of colour flowing and curling across the tile.'),
    sixties('clover', 'Clover', 'Four-petal flowers, each petal sharp at two hearts and round at two stars.'),
    sixties('halfmoons', 'Half-moons', 'Square cells, each holding two half-discs turned one of four ways.'),
    sixties('rainbow', 'Rainbow', 'One band of stripes sweeping across the field, narrowing as it goes.'),
    sixties('mesh', 'Mesh', 'A softly warped grid, a four-point star at about half its crossings.'),
    sixties('peel', 'Orange peel', 'Light petals in crossing circles, a star of colour in each gap between them.'),
    sixties('stars', 'Stars', 'Upright four-point stars in two colours, taking turns, light petals between them.'),
    sixties('weave', 'Weave', 'Rows of wave-shaped leaves, a light ribbon between each two rows, each row a quarter leaf before the last.'),
    sixties('brackets', 'Brackets', 'Open brackets, a smaller dark one in each, the rows a half step apart.'),
    sixties('hex', 'Hex', 'Ringed hexagons with a dot at the heart, a small light dot between each two.'),
    sixties('groove', 'Groove', 'Many thin bands flowing across together, crowding and parting.'),
    sixties('boxes', 'Boxes', 'Rounded squares in rings: one large where four small ones sit in the next cell.'),
    sixties('zigzag', 'Zigzag', 'Leaning columns that swing far to each side, a light line between, each column its colour.'),
    sixties('strips', 'Strips', 'Narrow columns cut into pieces of random lengths.'),
    sixties('agate', 'Agate', 'Banded beans on a slanted lattice, light worms, dots and yellow blobs between them.'),
    sixties('serpent', 'Serpent', 'Striped columns winding round a light dot at each turn.'),
    sixties('ogee', 'Ogee', 'Onion-shaped cells in light lines, ringed circles in each.'),
    sixties('frames', 'Frames', 'Nested light frames in columns, each column a half step from the next.'),
  ] },
  { slug: 'abstract', title: '3D Abstract', summary: 'Abstract sculptures in three dimensions that fill the tile: translucent veils, a vortex of slats, contour layers, paper craft, chrome folds, marble and more; in the theme\'s colours, a colour set, or black and white.', sample: { shape: 'lattice', colors: 'colorful', palette: 'black' }, subgroups: [
    sculpture('veils', 'Veils', 'Translucent ribbons fanned out, bending as they go, deeper in colour away from their bright edges.'),
    sculpture('twist', 'Twist', 'A tunnel of thin slats wound into a vortex, the slats in runs of one colour.'),
    sculpture('strata', 'Strata', 'Layers cut along the contours of a mound, each casting a soft shadow, down to a deep core.'),
    sculpture('paper', 'Paper', 'Paper craft from above: curled strips, a ball, a card cut along a wavy line, long soft shadows.'),
    sculpture('chrome', 'Chrome', 'Folds of liquid metal, mirroring a studio in the set\'s colours.'),
    sculpture('marble', 'Marble', 'Glossy swirls of two colours and a thin third, like poured paint.'),
    sculpture('stripes', 'Stripes', 'A wavy sheet in stripes, the light ones raised, each casting a fine shadow.'),
    sculpture('frills', 'Frills', 'Ruffled sheets stacked one on another, each smaller, like a flower.'),
    sculpture('lattice', 'Lattice', 'Two networks of tubes woven through each other, one light, one dark, fading into the depth.'),
    sculpture('tubes', 'Tubes', 'Thick tubes winding across the tile, fine rings across them, their colour stepping along.'),
    sculpture('slices', 'Slices', 'A block of thin upright slices, each waved a little more than the one before, its colour a step along the set.'),
    sculpture('opal', 'Opal', 'A soft form with fine ridges, its colour shifting with the angle, and a smooth sphere.'),
    sculpture('relief', 'Relief', 'Rounded ridges winding like a maze, seen from above in a raking light.'),
  ] },
  { slug: 'forms', title: '3D Forms', summary: 'Forms in three dimensions, in a studio: soft objects on a floor of the field\'s colour, one soft light and its shadows, in the theme\'s colours or a colour set.', sample: { shape: 'cookies', colors: 'colorful', palette: 'violet' }, subgroups: [
    scene('cookies', 'Cookies', 'Material\'s scalloped shapes, cookies, clover and flowers, puffed into 3D and floating over the floor.'),
    scene('pills', 'Pills', 'Capsules lying, leaning and standing on the floor.'),
    scene('melt', 'Melt', 'Soft forms melting into one another, their colours blending where they meet.'),
    scene('links', 'Links', 'A chain of interlocking rings over the floor.'),
    scene('stones', 'Stones', 'Smooth flat stones lying on the floor.'),
    scene('pillars', 'Pillars', 'A field of rounded columns of many heights, seen from above.'),
    scene('crests', 'Crests', 'Ranges of sharp ridges, one colour each, fading into the distance.'),
    scene('folds', 'Folds', 'A satin cloth of long folds, lit from the side.'),
    scene('arches', 'Arches', 'Material\'s arch standing in a row, solid and open in turn.'),
    scene('stack', 'Stack', 'Balanced stacks: a block, a disc and a ball.'),
    scene('ripple', 'Ripple', 'A ball over water, each ring around it one colour.'),
    scene('blocks', 'Blocks', 'Rounded cubes, some resting on the floor, some tumbling above it.'),
    scene('clouds', 'Clouds', 'Soft clouds floating low over the floor, flat underneath.'),
    scene('helix', 'Helix', 'Beads winding across the tile on a helix.'),
  ] },
  { slug: 'shapes', title: 'M3 shapes', summary: 'Material 3 Expressive shapes, material\'s own, laid out three ways.', sample: { shape: 'shapes' }, subgroups: [
    layout('scattered', 'Scattered', 'Shapes of mixed sizes and turns, spread over the tile.', {}, { name: 'Dense', attributes: { density: '1.5' } }),
    layout('tiles', 'Tiles', 'A tidy grid of upright shapes.', { layout: 'tiles' }, { name: 'Dense', attributes: { density: '1.4' } }),
    layout('orbit', 'Orbit', 'One large shape, smaller ones around it.', { layout: 'orbit' }, { name: 'Sparse', attributes: { density: '0.6' } }),
  ] },
  { slug: 'layers', title: 'Layers', summary: 'Flat layers of colour over one another: the patterns md3.io\'s pages use today.', sample: { shape: 'ribbons' }, subgroups: [
    layer('rings', 'Rings spreading from a corner. Component pages and Specs.'),
    layer('dunes', 'Soft sloping dunes. Develop and the other overviews.'),
    layer('pebbles', 'Rounded pebbles. Styles.'),
    layer('petals', 'Petals. The text pages and the Color lab.'),
    layer('waves', 'Diagonal bands.'),
    layer('swell', 'Rolling hills.'),
    layer('blobs', 'Free-form blobs.'),
    layer('ribbons', 'Flowing ribbons.'),
  ] },
];

// A gallery's tile: drawn in the browser, on a canvas (draw.ts); a page of 145 vector drawings was slow.
const art = (attributes: Attributes, slot = false) => `<div${slot ? ' slot="media"' : ''} class="mtrl-pattern pattern-art" aria-hidden="true"${Object.entries(attributes).map(([key, value]) => ` data-${key}="${escape(value)}"`).join('')}></div>`;
// The markup that draws a pattern: a tile and its attributes.
const markup = (attributes: Attributes) => `<div class="mtrl-pattern" aria-hidden="true"${Object.entries(attributes).map(([key, value]) => ` data-${key}="${escape(value)}"`).join('')}></div>`;
const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Each group's Tune controls (the owner, 2026-12-19): its kinds, its colour sets (the first kind's variations, each
// set once), the parameters its family reads (waves.ts, shapes.ts) and the seed. Written once per page.
const COLOUR_KEYS = ['roles', 'colors', 'palette'];
const SEED: PlaygroundControl = { label: 'New seed', icon: 'casino', kind: 'seed', attribute: 'data-seed' };
/** A menu of values for one attribute; the default's choice removes it. */
const values = (label: string, icon: string, attribute: string, choices: readonly (readonly [string, string | null])[]): PlaygroundControl =>
  ({ label, icon, kind: 'menu', attribute, options: choices.map(([name, value]) => value === null ? { label: name } : { label: name, value }) });
// A 2D pattern's scale (src/client/patterns/waves.ts patternScale): it zooms in on the drawing's centre, so the
// pattern always fills its tile.
const SCALE = values('Scale', 'zoomIn', 'data-scale', [['1×', null], ['1.25×', '1.25'], ['1.5×', '1.5'], ['2×', '2'], ['3×', '3']]);
// The Sixties also zoom out (the owner, 2026-12-24: "unzoom 3 to 0.2"): their repeating kinds fill any view with copies;
// one drawn once (Liquid, Rainbow) stops at 1×.
const SIXTIES_SCALE = values('Scale', 'zoomIn', 'data-scale', [['0.2×', '0.2'], ['0.33×', '0.33'], ['0.5×', '0.5'], ['0.75×', '0.75'], ['1×', null], ['1.5×', '1.5'], ['2×', '2'], ['3×', '3']]);
const PARAMETERS: Record<string, PlaygroundControl[]> = {
  layers: [
    values('Waves', 'waves', 'data-waves', [['3', '3'], ['5', '5'], ['7', null], ['10', '10'], ['16', '16']]),
    values('Depth', 'layers', 'data-depth', [['None', '0'], ['1', '1'], ['3', null], ['5', '5'], ['8', '8']]),
    values('Points', 'scatterPlot', 'data-points', [['2–4', '2-4'], ['3–6', '3-6'], ['4–8', null], ['6–12', '6-12'], ['8–16', '8-16']]),
    values('Amplitude', 'height', 'data-amplitude', [['8–16', '8-16'], ['16–32', '16-32'], ['32–64', null], ['64–128', '64-128'], ['100–200', '100-200']]),
    values('Gradients', 'gradient', 'data-gradient', [['Off', null], ['On', 'on']]),
    SCALE,
  ],
  shapes: [values('Density', 'grain', 'data-density', [['0.5', '0.5'], ['0.75', '0.75'], ['1', null], ['1.5', '1.5'], ['2', '2']]), SCALE],
  m3: [SCALE],
  sixties: [SIXTIES_SCALE],
};
const controlsFor = (group: Group): PlaygroundControls => {
  const names = [...new Set(group.subgroups.flatMap(sub => Object.keys(sub.base)))];
  const kinds = group.subgroups.map(sub => ({ label: sub.title, set: Object.fromEntries(names.map(name => [`data-${name}`, sub.base[name] ?? null])) }));
  const seen = new Set<string>();
  const colours = group.subgroups[0]!.variations.flatMap(variation => {
    const set = Object.fromEntries(COLOUR_KEYS.map(name => [`data-${name}`, variation.attributes[name] ?? null]));
    const id = JSON.stringify(set);
    if (seen.has(id)) return [];
    seen.add(id);
    return [{ label: variation.name, set }];
  });
  return { target: '.mtrl-pattern', items: [
    { label: group.slug === 'shapes' ? 'Layout' : 'Kind', icon: 'category', kind: 'menu', options: kinds },
    { label: 'Colours', icon: 'palette', kind: 'menu', options: colours },
    ...PARAMETERS[group.slug] ?? [],
    SEED,
  ] };
};
const controlsId = (group: Group) => `pattern-controls-${group.slug}`;

// Each tile is a playground (the owner, 2026-12-19: the component playground renders the patterns): the tile, its
// markup as its code, editable (an attribute edited redraws it, draw.ts), and its own light or dark mode.
// A kind's playground on a wide screen (site.css .patterns-detail): its pattern is drawn for that box, and
// covers a narrower one as a background image would.
const DETAIL_SIZE = [960, 572] as const;
const tile = (group: Group, base: Attributes, variation: Variation) => {
  const all = { ...base, ...variation.attributes };
  // Drawn on the server, as SVG, like the page's header: shown at first paint (the browser draws a 3D one, and
  // draws a canvas in its place once a control changes it, draw.ts).
  const svg = patternSvg(name => all[name], ...DETAIL_SIZE);
  const figure = svg ? `${markup(all).slice(0, -'</div>'.length)}${svg}</div>` : art(all);
  return renderPlaygrounds({ id: `pattern-${slug(Object.values(base).join('-'))}`, slug: 'pattern', values: [{
    key: slug(variation.name), name: `${variation.name.toLowerCase()} pattern`, background: 'none', drawn: svg !== null,
    figure: `<div class="pattern-figure">${figure}</div>`, codes: [{ framework: 'html', html: highlightCode(markup(all), 'xml') }],
    tools: { controls: { ref: controlsId(group) } },
  }] });
};

/** The overview: a card per group, its sample drawn as its media. */
export const patternsOverview = () => ({
  html: `<div class="docs-grid patterns__groups">${PATTERN_GROUPS.map(group => docCard({ name: group.title, href: `/styles/patterns/${group.slug}/`, summary: `${group.summary} ${group.subgroups.length} kinds.`, media: art(group.sample, true) })).join('')}</div>`,
  toc: [] as { id: string; title: string }[],
});

/** A group's page: a section per subgroup, its variations side by side. */
export function patternsGroup(slug: string) {
  const group = PATTERN_GROUPS.find(item => item.slug === slug);
  if (!group) return null;
  // A card per kind (the owner, 2026-12-19: "just have 16 but without playground. Just the canvas"), its tile drawn
  // like a page's header, opening the kind's page.
  return {
    title: group.title, summary: group.summary,
    html: `<div class="docs-grid patterns__groups">${group.subgroups.map(sub => docCard({ name: sub.title, href: `/styles/patterns/${group.slug}/${sub.id}/`, summary: sub.summary,
      kicker: sub.repeats ? 'Repeats' : undefined, media: art({ ...sub.base, ...sub.variations[0]!.attributes }, true) })).join('')}</div>`,
    toc: [] as { id: string; title: string }[],
  };
}

/** A subgroup's page: its variations, larger, two by two. */
export function patternsSubgroup(slug: string, id: string) {
  const group = PATTERN_GROUPS.find(item => item.slug === slug);
  const sub = group?.subgroups.find(item => item.id === id);
  if (!group || !sub) return null;
  return {
    title: sub.title, summary: sub.repeats ? `${sub.summary} One tile, repeated: seamless at any size.` : sub.summary, group: group.title,
    // One large playground (the owner, 2026-12-19: "only one big playground, same size as the nine small ones"), its
    // controls in a toolbar at its top left: the kind's first variation to start.
    html: `${controlsScript(controlsId(group), controlsFor(group))}<div class="patterns-detail">${tile(group, sub.base, sub.variations[0]!)}</div>`,
  };
}

/** Every patterns page in reading order: the overview, then each group and its kinds' pages. */
export const patternsOrder = () => [
  { name: 'Patterns', href: '/styles/patterns/' },
  ...PATTERN_GROUPS.flatMap(group => [
    { name: group.title, href: `/styles/patterns/${group.slug}/` },
    ...group.subgroups.map(sub => ({ name: `${group.title}: ${sub.title}`, href: `/styles/patterns/${group.slug}/${sub.id}/` })),
  ]),
];

/** The Styles drawer's patterns: one entry, its groups under it (the owner, 2026-12-19); a kind's page is reached from its group's. */
export const patternsDrawer = () => [
  { name: 'Patterns', id: 'patterns', href: '/styles/patterns/', items: PATTERN_GROUPS.map(group => ({ name: group.title, href: `/styles/patterns/${group.slug}/` })) },
];
