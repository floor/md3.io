// A material bump, start to push-ready (decided 2026-11-27): bun run bump:material [version]
//
//   1. refuses while the last nightly browser suite failed (scripts/nightly-browser.ts)
//   2. installs material at the version (npm's next when none is given: md3.io runs on it, the owner, 2026-11-29)
//   3. resyncs the sizes and pins the theme generator fixture from that version's tag
//   4. builds, then runs typecheck, the unit tests, docs:check and the targeted browser checks
//
// The full browser suite runs nightly instead of on each bump. It stops at the first failure and commits nothing.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { nightlyStatus } from './nightly-browser-status';
import { syncHeapBudgets } from './sync-heap-budgets';
import { syncSizes } from './sync-sizes';

const defaultRoot = resolve(import.meta.dir, '..');
export const MATERIAL_REPOSITORY = 'https://github.com/floor/material';

const runIn = (cwd: string, ...cmd: string[]) => {
  console.log(`$ ${cmd.join(' ')}`);
  const { exitCode } = Bun.spawnSync(cmd, { cwd, stdout: 'inherit', stderr: 'inherit' });
  if (exitCode !== 0) throw new Error(`bump: ${cmd.join(' ')} exited ${exitCode}`);
};

const fetchText = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.text();
};

export async function resolveMaterialCommit(version: string, commit?: string): Promise<string> {
  if (commit) {
    const trimmed = commit.trim();
    if (/^[0-9a-f]{40}$/.test(trimmed)) return trimmed;
    if (/^[0-9a-f]{7,39}$/.test(trimmed)) {
      const proc = Bun.spawnSync(['gh', 'api', `repos/floor/material/commits/${trimmed}`, '--jq', '.sha'], { stdout: 'pipe', stderr: 'pipe' });
      const expanded = proc.stdout.toString().trim();
      if (proc.exitCode === 0 && /^[0-9a-f]{40}$/.test(expanded)) return expanded;
      throw new Error(`bump: could not resolve short commit ${trimmed} in ${MATERIAL_REPOSITORY}`);
    }
    throw new Error(`bump: invalid commit sha ${trimmed}`);
  }
  const tag = `v${version}`;
  const listed = Bun.spawnSync(['git', 'ls-remote', MATERIAL_REPOSITORY, `refs/tags/${tag}^{}`, `refs/tags/${tag}`], { stdout: 'pipe' }).stdout.toString().trim().split('\n');
  const resolved = (listed.find(line => line.endsWith('^{}')) ?? listed[0] ?? '').split('\t')[0];
  if (!/^[0-9a-f]{40}$/.test(resolved)) throw new Error(`bump: no tag ${tag} in ${MATERIAL_REPOSITORY} (pass --commit <sha> before publish)`);
  return resolved;
}

export async function pinThemeGeneratorFixture(targetRoot: string, version: string, commit?: string): Promise<string> {
  const fixtures = resolve(targetRoot, 'test/fixtures');
  const metadataFile = resolve(fixtures, `material-${version}-generator.json`);
  const resolvedCommit = await resolveMaterialCommit(version, commit);
  if (existsSync(metadataFile)) return resolvedCommit;
  const raw = (path: string) => fetchText(`https://raw.githubusercontent.com/floor/material/${resolvedCommit}/${path}`);
  const source = await raw('scripts/generate-themes.ts');
  writeFileSync(resolve(fixtures, `material-${version}-generate-themes.ts.txt`), source);
  writeFileSync(resolve(fixtures, `material-${version}-LICENSE.txt`), await raw('LICENSE'));
  writeFileSync(metadataFile, `${JSON.stringify({
    version, repository: MATERIAL_REPOSITORY, commit: resolvedCommit, path: 'scripts/generate-themes.ts',
    sha256: createHash('sha256').update(source).digest('hex'), license: `material-${version}-LICENSE.txt`,
  }, null, 2)}\n`);
  console.log(`bump: pinned the theme generator fixture at ${resolvedCommit.slice(0, 8)}`);
  return resolvedCommit;
}

export async function syncMaterialData(targetRoot: string, options: { version: string; commit?: string }): Promise<{ commit: string }> {
  const commit = await resolveMaterialCommit(options.version, options.commit);
  const ref = options.commit ? commit : undefined;
  await syncSizes(targetRoot, ref);
  runIn(targetRoot, 'bun', 'run', 'sizes');
  await syncHeapBudgets(targetRoot, ref);
  await pinThemeGeneratorFixture(targetRoot, options.version, commit);
  return { commit };
}

if (import.meta.main) {
  const root = defaultRoot;
  const run = (...cmd: string[]) => {
    try { runIn(root, ...cmd); } catch (error) { console.error(error instanceof Error ? error.message : String(error)); process.exit(1); }
  };

  const nightly = nightlyStatus(root);
  if (nightly && !nightly.ok) {
    console.error(`bump: the nightly browser suite failed on ${nightly.at} (main ${nightly.commit.slice(0, 8)}); fix it first. Log: ${nightly.log}`);
    process.exit(1);
  }
  if (!nightly) console.warn('bump: no nightly browser result yet; going on.');
  else if (Date.now() - Date.parse(nightly.at) > 36 * 3600_000) console.warn(`bump: the last nightly browser result is from ${nightly.at}; is md3.io-nightly running?`);

  const version = process.argv[2] ?? (JSON.parse(await fetchText('https://registry.npmjs.org/material/next')) as { version: string }).version;
  if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version)) throw new Error(`bump: ${version} is not a version`);
  console.log(`bump: material ${version}`);

  run('bun', 'add', `material@${version}`);
  await syncMaterialData(root, { version });

  run('bun', 'run', 'build');
  run('bun', 'run', 'typecheck');
  run('bun', 'test', './test/');
  run('bun', 'run', 'docs:check');
  run('bun', 'run', 'test:browser:bump');
  console.log(`bump: material ${version} is ready to commit (${readFileSync(resolve(root, 'package.json'), 'utf8').includes(`"material": "${version}"`) ? 'package.json updated' : 'check package.json'}).`);
}
