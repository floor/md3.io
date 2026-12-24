// Every playground's code view lists the frameworks for its menu, each with its logo (render.ts). A page of nine
// playgrounds carried nine copies of six logos, about 15 KB each, and their gradient ids nine times over. The first
// list in a response keeps the logos; the others keep each framework's id and label, and the menu takes the logo
// from the first (src/client/playground/features.ts, withFrameworkMenu). A content-only load is a response of its
// own, so its first playground holds them too.
const LIST = /<span class="playground__frameworks" hidden>([\s\S]*?<\/svg><\/span>)<\/span>/g;
const LOGO = /(<span data-framework="[^"]+" data-label="[^"]*">)<svg[\s\S]*?<\/svg>(<\/span>)/g;

export function shareFrameworkLogos(body: string): string {
  let first = true;
  return body.replace(LIST, (list: string, inner: string) => {
    if (first) { first = false; return list; }
    return `<span class="playground__frameworks" hidden>${inner.replace(LOGO, '$1$2')}</span>`;
  });
}
