// Fallback empty map for typecheck and unit tests; scripts/build.ts redirects this
// module to dist/photo-preview-map.json during Bun.build().
const map: Record<string, string> = {};
export default map;
