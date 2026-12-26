/**
 * The visitor's time as a status bar writes it: hours and minutes in their own format, without AM or PM. Self-contained:
 * the server also writes it into the page as is (CLOCK), which knows neither their time zone nor their format.
 */
export function clockTime(): string {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).formatToParts(new Date())
    .filter(part => part.type === 'hour' || part.type === 'minute' || (part.type === 'literal' && /^[:.h]\s?$/.test(part.value))).map(part => part.value).join('').trim();
}

/** For the head of a page with a status bar: each bar calls it as it is parsed (statusBar, src/server/catalog.ts), so
 * its clock has the visitor's time in the bar's first paint. The site's script keeps it (src/client/site/clock.ts). */
export const CLOCK = `<script>window.setClock = clock => { clock.textContent = (${clockTime.toString()})(); clock.dataset.clockSet = ''; }</script>`;
