---
created: 2026-11-30
updated: 2026-12-21
status: published
lead: What to import, what each sheet holds, and how your CSS wins.
---

# Stylesheets

Which stylesheet to import, and what each one holds. The web components and the framework components carry their own
styles in their shadow roots: they need only a base, for the theme and its tokens. The factories render in the page,
so they need the page's stylesheets.

## Factories: all, or only what you use

Import everything once:

```typescript
import 'material/styles';
```

Or the base, then the components you use:

```typescript
import 'material/styles/base';
import 'material/styles/button';
import 'material/styles/text-field';

// Another theme, and the utility classes, if you want them
import 'material/themes/vibrant';
import 'material/styles/utilities';
```

One way or the other, not both. Each entry imports what it depends on (the select brings the text field and the
menu), and a bundler keeps one copy. These entries import CSS, so they do not load in plain Node.

A page whose factory buttons all stay filled, small and round can use a smaller sheet in place of the button's:

```typescript
import 'material/styles/base';
import 'material/styles/button-filled-small-round';
import createButton from 'material/components/button';

const save = createButton({ text: 'Save', variant: 'filled', size: 's', shape: 'round' });
document.body.append(save.element);
```

Any other variant, size or shape, set later too, needs `material/styles/button`. Tabs, cards and other components may
already bring that one; the small sheet is then only extra.

## What each one holds

| Import | Holds |
|--------|-------|
| `material/styles/base` | The baseline theme in light and dark, the colour, shape and typeface tokens, a reset and the ripple |
| `material/styles/base-elements` | The same without the page's ripple rules: for pages of web components |
| `material/styles/base-lite` | The theme, its tokens, the body theme and the reduced-motion switch; no reset, ripple or contrast modes |
| `material/styles/contrast` | The baseline's medium and high contrast, for explicit contrast attributes |
| `material/styles/typography` | The type scale, its classes (`.mtrl-display-large` to `.mtrl-label-small`), the text utilities, headings and paragraphs |
| `material/styles/utilities` | The utility classes |
| `material/styles/<component>` | One component, with what it depends on |
| `material/styles` | The standard components, typography, and the twelve themes with their contrast levels |
| `material/styles/m` | The main sheet under the `m-` prefix, with the baseline and high contrast themes under `--m-*` |
| `material/elements/styles-m` | For the web components: the element stylesheets, and the `m-` prefix set. No theme: load it with `material/styles/m` |

- **One base per page.** `base` works everywhere. A page of web components only can take `base-elements`, since each
  shadow root has its own ripple, or `base-lite`, without the reset and the contrast modes. Factories, and `data-ripple`
  on the page, need `base`.
- **Typography** is for pages that use the type classes or material's headings, or read a `--mtrl-sys-typescale-*`
  token in their own CSS. It loads after the base, which its import takes care of.
- **Opt-in components**, such as the [scaffold](scaffold.md), have their own stylesheets and are in none of these.

## The `m-` prefix

Apart from the last two rows, every class and token above carries the `mtrl-` prefix
(`.mtrl-button`, `--mtrl-sys-color-primary`). That prefix is deprecated: in 4.0 the default
becomes `m-` (`.m-button`, `--m-sys-color-primary`). Nothing breaks until then, and a page can
opt in now, in two steps: its styles from the `m-` Sass entry, which holds the theme, and the
prefix set in JavaScript.

For the web components, `material/elements/styles-m` brings the element stylesheets and sets the
prefix. Without the page's `m-` styles the components have no theme: a filled button is
transparent.

```typescript
import 'material/styles/m';
import 'material/elements/styles-m';
```

For the factories, set the prefix in code, before any component or element is created.
`setPrefix` alone changes only the names the factories write, not the page's CSS.

```typescript
import { setPrefix } from 'material/core';
import 'material/styles/m';

setPrefix('m');
```

Setting it after the first component exists throws. `material/styles/m` is the main sheet under
`--m-*`, the baseline and high contrast themes included; the pre-upgrade CSS is not in it, and
follows the prefix set in code through `preupgradeStyles()`. A theme compiled with Sass takes the
prefix from its configuration (`$prefix: "m"`, see [Custom properties](custom-properties.md#sass-configuration));
the ready-made theme files keep the default prefix. Server rendering with inline styles, the
default, emits `m-` CSS; link mode serves the `mtrl-` stylesheets and throws when the prefix has
been changed.

## Your CSS wins

The base and the per-component stylesheets are in ordered `mtrl.*` cascade layers, so your own unlayered CSS overrides
them whatever its specificity. `material/styles` is in no layer: there, specificity and order decide. With Tailwind,
see [Tailwind CSS](tailwind.md). To change a component's look, set its custom properties; for the theme, see [Custom properties](custom-properties.md).

## Compile them yourself

The Sass sources ship in `material/src/styles`: the [Sass configuration](custom-properties.md#sass-configuration) covers the
switches, and [Web Components](web-components.md#application-compiled-element-styles) the shadow styles. One that
changes the size most is the contrast rules:

```scss
@use "material/src/styles/themes" with ($contrast-emit: none);
```

| `$contrast-emit` | Rules beside the standard light and dark roles |
|------------------|------------------------------------------------|
| `all` (default) | Medium and high contrast, by attribute and by the system's preference |
| `explicit` | By attribute only |
| `preference` | By the system's preference only |
| `none` | None: the page answers neither |

The stylesheet you import ready-made keeps them all.
