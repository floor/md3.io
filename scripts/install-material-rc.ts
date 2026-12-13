// The same gate installer runs before and after publication. Only material's locator
// changes for an unpublished candidate; the rest of the reviewed graph stays frozen.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { computeIntegrity, installWithFileLocator, validateTarballMembers, verifyIntegrityMatch } from './material-rc';

export function installCandidateGraph(root: string, snapshotPath: string, version: string, integrity: string): void {
  const actual = computeIntegrity(readFileSync(snapshotPath));
  if (actual !== integrity) throw new Error('material:rc: candidate tarball integrity mismatch');
  const pinned = verifyIntegrityMatch(readFileSync(resolve(root, 'bun.lock'), 'utf8'), version, actual);
  if (!pinned.ok) throw new Error(`material:rc: ${pinned.reason}`);

  const tar = (args: string[]) => {
    const result = Bun.spawnSync(['tar', ...args, snapshotPath], { stdout: 'pipe', stderr: 'pipe' });
    if (result.exitCode !== 0) throw new Error('material:rc: candidate archive could not be read');
    return result.stdout.toString();
  };
  validateTarballMembers(tar(['-tvzf']), tar(['-tzf']));
  const manifest = Bun.spawnSync(['tar', '-xOf', snapshotPath, 'package/package.json'], { stdout: 'pipe', stderr: 'pipe' });
  if (manifest.exitCode !== 0) throw new Error('material:rc: candidate manifest could not be read');
  const pkg = JSON.parse(manifest.stdout.toString());
  if (pkg.name !== 'material' || pkg.version !== version) throw new Error('material:rc: candidate manifest does not match the reviewed material version');

  const published = Bun.spawnSync(['bun', 'install', '--frozen-lockfile'], { cwd: root, stdout: 'inherit', stderr: 'inherit' });
  if (published.exitCode !== 0) {
    console.log('material:rc: registry install unavailable; installing validated candidate graph');
    installWithFileLocator(root, snapshotPath, version);
  }
  const installed = JSON.parse(readFileSync(resolve(root, 'node_modules/material/package.json'), 'utf8'));
  if (installed.name !== 'material' || installed.version !== version) throw new Error('material:rc: installed material does not match the reviewed version');
}

if (import.meta.main) {
  const [snapshot, version, integrity] = process.argv.slice(2);
  if (!snapshot || !version || !integrity || process.argv.length !== 5) throw new Error('usage: bun scripts/install-material-rc.ts <candidate.tgz> <version> <integrity>');
  installCandidateGraph(process.cwd(), resolve(snapshot), version, integrity);
}
