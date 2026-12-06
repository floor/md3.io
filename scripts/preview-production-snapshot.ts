export {};
// Separate processes reset material's SSR ID counters. Identical clock/random
// inputs make its generated menu IDs identical without ignoring any HTML bytes.
Date.now = () => Date.parse('2026-12-06T00:00:00Z');
Math.random = () => 0.5;
console.log = () => {}; // Module startup diagnostics are not part of the JSON result.
const entry = process.argv[2];
if (!entry) throw new Error('expected a server entry path');
const { handleRequest } = await import(entry) as { handleRequest(request: Request): Promise<Response> };
const responses = [];
for (const path of ['/', '/get-started/', '/components/button/', '/components/button/develop/', '/develop/', '/robots.txt', '/sitemap.xml', '/not-found/']) {
  const response = await handleRequest(new Request(`http://localhost${path}`));
  responses.push({ path, status: response.status, headers: [...response.headers], body: await response.text() });
}
process.stdout.write(JSON.stringify(responses));
