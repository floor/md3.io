// Preloaded into a site a check starts (bun --preload): npm's registry does not answer, as in an outage, which the site
// is made for. What it shows then comes from its own install and the origins the check gives it, not from the tags
// npm holds that day.
const live = globalThis.fetch;
globalThis.fetch = Object.assign((input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
  const url = new URL(input instanceof Request ? input.url : input);
  return url.hostname === 'registry.npmjs.org' ? Promise.resolve(new Response(null, { status: 503 })) : live(input, init);
}, { preconnect: live.preconnect });
