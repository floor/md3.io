// The Typography page (/styles/typography/): the Material 3 type scale as material ships it, one material
// card per role, in the Shape page's pattern (the owner, 2026-12-22: "use card for the content. and follow
// the same pattern as the other pages"). Every value is read from material's compiled CSS (src/server/tokens.ts).
import { renderElement } from 'material/ssr';
import { renderStyles } from './playground-panel';
import { components } from '../shared/components';
import { fontWeights, mtrlVersion, roleUsage, typescale, unloadedFonts, type TypeStyle } from './tokens';
import type { ContentsItem } from './on-this-page';

const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const label = (role: string) => role.charAt(0).toUpperCase() + role.slice(1).replaceAll('-', ' ');
const px = (value: string) => value.replace(/px$/, '');
const inline = (style: TypeStyle) => `font-family:${style.font};font-size:${style.fontSize};line-height:${style.lineHeight};letter-spacing:${style.letterSpacing};font-weight:${style.fontWeight}`;

const usedBy = (role: string) => (roleUsage[role] ?? []).map(slug => slug in components
  ? `<a href="/components/${slug}/">${escape(components[slug as keyof typeof components].name)}</a>`
  : escape(label(slug)));

/** One role: its specimen on the card's stage, then its name, values, components and class. */
function card(name: string, specimen: string, spec: string, used: string[], utility?: string): string {
  const body = `<div class="type-card__body"><h3>${escape(name)}</h3><p class="type-card__spec">${spec}</p>`
    + (used.length ? `<p class="type-card__used">Used by ${used.join(', ')}</p>` : '')
    + (utility ? `<p class="type-card__class"><code>.${utility}</code></p>` : '')
    + '</div>';
  return renderElement('m-card', { variant: 'filled', class: 'type-card' }, `<div slot="media" class="type-card__stage">${specimen}</div>${body}`, renderStyles);
}

const roleCard = (style: TypeStyle, text: string) => card(
  label(style.role),
  `<span class="type-card__sample" style="${escape(inline(style))}">${escape(text)}</span>`,
  `${px(style.fontSize)} / ${px(style.lineHeight)} px · ${style.fontWeight}${style.letterSpacing !== '0' ? ` · ${escape(style.letterSpacing)}` : ''}`,
  usedBy(style.role),
  style.utility ? `mtrl-${style.role}` : undefined,
);

const SECTIONS = [
  { id: 'display-headline-and-title', title: 'Display, headline and title', lead: 'Large, short text: a hero number, a page or dialog heading, an app bar or card title.', roles: /^(display|headline|title)-/, text: () => 'Aa' },
  { id: 'body-and-label', title: 'Body and label', lead: 'Running text, and the text of buttons, chips, tabs and navigation.', roles: /^(body|label)-/, text: (role: string) => role.startsWith('body') ? 'The quick brown fox jumps over the lazy dog' : 'Save changes' },
];

export function typographyPage(): { html: string; toc: ContentsItem[] } {
  const sections = SECTIONS.map(section => ({ id: section.id, title: section.title,
    html: `<p>${section.lead}</p><div class="docs-grid type-grid">${typescale.filter(style => section.roles.test(style.role)).map(style => roleCard(style, section.text(style.role))).join('')}</div>` }));
  if (fontWeights.length) sections.push({ id: 'font-weights', title: 'Font weights',
    html: `<p>The scale uses regular (400) and medium (500); the other weights are utility classes for emphasis.</p><div class="docs-grid type-grid">${fontWeights.map(({ name, weight }) => card(label(name),
      `<span class="type-card__sample" style="font-family:Roboto, sans-serif;font-size:45px;line-height:52px;font-weight:${escape(weight)}">Aa</span>`, escape(weight), [], `mtrl-font-${name}`)).join('')}</div>` });
  const intro = `<p>The Material 3 type scale has five roles in three sizes. Each card shows a role as <code>material</code> ${escape(mtrlVersion)} ships it: size / line height in px, weight and tracking, the components that use it, and its utility class. The values are read from <code>material</code>'s compiled CSS.</p>`
    + (unloadedFonts.length ? `<p class="type-note"><code>material</code>'s type scale names ${unloadedFonts.map(escape).join(', ')}, which md3.io does not load: the samples show your browser's fallback.</p>` : '');
  return {
    html: `<div class="type-page">${intro}${sections.map(section => `<h2 id="${section.id}">${section.title}</h2>${section.html}`).join('')}</div>`,
    toc: sections.map(section => ({ id: section.id, title: section.title })),
  };
}
