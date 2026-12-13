// Copies material's own size measurement (SIZES.md, written by material's scripts/size.ts with
// `bun run size --markdown`, and checked by its CI) for the material version this site pins,
// from that release's tag, to data/material-sizes.md. The package does not ship SIZES.md.
// Run it whenever the material pin changes: the build fails while the copy names another version.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const defaultRoot = resolve(import.meta.dir, '..');

function refFromArgs(argv: string[]): string | undefined {
  for (let i = 0; i < argv.length; i++) {
    if ((argv[i] === '--commit' || argv[i] === '--ref') && argv[i + 1]) return argv[i + 1];
  }
  return undefined;
}

export async function syncSizes(targetRoot = defaultRoot, ref?: string): Promise<string> {
  const version = JSON.parse(readFileSync(resolve(targetRoot, 'node_modules/material/package.json'), 'utf8')).version as string;
  const gitRef = ref ?? `v${version}`;
  const url = `https://raw.githubusercontent.com/floor/material/${gitRef}/SIZES.md`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const body = await response.text();
  if (!body.includes('<!-- size-table -->')) throw new Error(`${url} has no <!-- size-table --> markers`);
  writeFileSync(resolve(targetRoot, 'data/material-sizes.md'), `<!-- material ${version}, copied from ${url} -->\n${body}`);
  console.log(`data/material-sizes.md: material ${version}`);
  return version;
}

if (import.meta.main) {
  await syncSizes(defaultRoot, refFromArgs(process.argv.slice(2)));
}
