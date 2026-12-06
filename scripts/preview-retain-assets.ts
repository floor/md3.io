import { readdirSync, readFileSync, writeFileSync, existsSync, lstatSync, mkdirSync, copyFileSync, realpathSync } from 'node:fs';
import { resolve, relative, dirname, isAbsolute, sep } from 'node:path';
const inventoryName = '.preview-current-assets.json';
function files(root: string, dir = root): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = resolve(dir, name), stat = lstatSync(path);
    if (stat.isSymbolicLink()) throw new Error('preview assets must not contain links');
    return stat.isDirectory() ? files(root, path) : stat.isFile() && name !== inventoryName ? [relative(root, path)] : [];
  });
}
function safe(root: string, name: string): string {
  if (typeof name !== 'string' || isAbsolute(name) || name.split(/[\\/]/).includes('..')) throw new Error('invalid preview asset inventory path');
  const path = resolve(root, name);
  if (!path.startsWith(root + sep)) throw new Error('asset outside preview build');
  return path;
}
/** Record the candidate before retention: the next pass copies only this build,
 * never the older files that happen to be present beside it. */
export function retainPreviousAssets(previous: string, candidate: string): void {
  if (lstatSync(previous).isSymbolicLink() || lstatSync(candidate).isSymbolicLink()) throw new Error('preview build roots must not be links');
  previous = realpathSync(previous); candidate = realpathSync(candidate);
  const current = files(candidate);
  const inventory = resolve(previous, inventoryName);
  const prior: unknown = existsSync(inventory) ? JSON.parse(readFileSync(inventory, 'utf8')) : files(previous);
  if (!Array.isArray(prior) || !prior.every(name => typeof name === 'string')) throw new Error('invalid preview asset inventory');
  for (const name of prior) {
    const source = safe(previous, name), destination = safe(candidate, name);
    if (!existsSync(source) || existsSync(destination)) continue;
    if (!realpathSync(source).startsWith(previous + sep) || !lstatSync(source).isFile()) throw new Error('invalid previous asset');
    mkdirSync(dirname(destination), { recursive: true }); copyFileSync(source, destination);
  }
  writeFileSync(resolve(candidate, inventoryName), JSON.stringify(current) + '\n');
}
if (import.meta.main) {
  if (!process.argv[2] || !process.argv[3]) throw new Error('expected previous and candidate build paths');
  retainPreviousAssets(process.argv[2], process.argv[3]);
}
