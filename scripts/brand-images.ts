// The site's icons, drawn in a browser and committed: the server serves them from public/ and the
// deploy builds nothing. Run after changing the mark below: `bun run brand-images`.
//
// The share image is the adopted card, committed as is (public/og-image.png). This script
// does not draw or write it.
//
//   - favicon.svg: the rail's Home icon (icons/gem.svg; the owner, 2026-12-02), in on-surface-variant,
//     lighter on a dark tab.
//   - favicon.ico: that icon at 16 and 32 px (PNG payloads in an ICO).
//   - apple-touch-icon.png: 180 px, that icon on the site's background with 12% padding,
//     square: iOS rounds the corners itself.
import { chromium, type Page } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dir, '..');
const publicDir = resolve(root, 'public');
const mark = readFileSync(resolve(root, 'assets/brand/mark.svg'), 'utf8');
const dataUrl = `data:image/svg+xml;base64,${Buffer.from(mark).toString('base64')}`;
const gem = readFileSync(resolve(root, 'icons/gem.svg'), 'utf8');
/** The gem in one color, for the raster icons. */
const gemIn = (color: string) => gem.replace(' aria-hidden="true"', '').replace('fill="currentColor"', `fill="${color}"`);
const favicon = gem.replace(' width="24" height="24"', '').replace('fill="currentColor" aria-hidden="true">',
  'fill="#49454f" role="img" aria-label="material"><title>material</title><style>@media (prefers-color-scheme: dark) { svg { fill: #cac4d0 } }</style>');
const urlOf = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

/** The mark at a size, with padding on a background, or on nothing. */
async function renderMark(page: Page, size: number, padding = 0, background = 'transparent', source = dataUrl): Promise<Buffer> {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:${background}}img{display:block;box-sizing:border-box;width:${size}px;height:${size}px;padding:${padding}px}</style><img src="${source}" alt="">`);
  await page.locator('img').evaluate((img: HTMLImageElement) => img.decode());
  return page.screenshot({ omitBackground: background === 'transparent' });
}
/** An ICO of PNG images: a 6-byte header, a 16-byte entry per image, then the images. */
function ico(images: { size: number; png: Buffer }[]): Buffer {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const entry = 6 + 16 * i;
    header.writeUInt8(size % 256, entry);
    header.writeUInt8(size % 256, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(image => image.png)]);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  writeFileSync(resolve(publicDir, 'favicon.svg'), favicon.trim() + '\n');
  const [png16, png32] = [await renderMark(page, 16, 0, 'transparent', urlOf(gemIn('#49454f'))), await renderMark(page, 32, 0, 'transparent', urlOf(gemIn('#49454f')))];
  writeFileSync(resolve(publicDir, 'favicon.ico'), ico([{ size: 16, png: png16 }, { size: 32, png: png32 }]));
  writeFileSync(resolve(publicDir, 'apple-touch-icon.png'), await renderMark(page, 180, Math.round(180 * 0.12), '#0c0c10', urlOf(gemIn('#cac4d0'))));
  console.log('Wrote favicon.ico and apple-touch-icon.png to public/.');
}
finally {
  await browser.close();
}
