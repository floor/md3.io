// Vendor an immutable material release, including split records introduced in 3.17.x.
// Coverage is calculated by that release's own generator, not inferred from match counts.
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validateSpecsBundle } from './specs-sync-data';

const root = resolve(import.meta.dir, '..');
const repository = 'https://github.com/floor/material';
async function command(cwd: string, args: string[]): Promise<string> {
  const child = Bun.spawn(args, { cwd, stdout: 'pipe', stderr: 'pipe' });
  const [stdout, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  if (code !== 0) throw new Error(`${args[0]} failed (${code}): ${stderr || stdout}`);
  return stdout.trim();
}
async function get(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

export async function syncSpecs() {
  const version = (JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8')) as { dependencies: Record<string, string> }).dependencies.material!;
  if (!/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version)) throw new Error(`Material must be pinned to a release: ${version}`);
  const tag = `v${version}`;
  const refs = (await command(root, ['git', 'ls-remote', `${repository}.git`, `refs/tags/${tag}`, `refs/tags/${tag}^{}`])).split('\n').map(line => line.split(/\s+/));
  const commit = refs.find(([, ref]) => ref?.endsWith('^{}'))?.[0] ?? refs.find(([, ref]) => ref === `refs/tags/${tag}`)?.[0];
  if (!commit || !/^[0-9a-f]{40}$/.test(commit)) throw new Error(`No immutable commit for ${tag}`);
  const raw = `https://raw.githubusercontent.com/floor/material/${commit}/conformance`;
  const legacy = await fetch(`${raw}/matrix.json`);
  let matrix: unknown;
  let coverage: unknown;
  if (legacy.ok) {
    matrix = await legacy.json();
    coverage = await (await get(`${raw}/coverage.json`)).json();
  } else {
    if (legacy.status !== 404) throw new Error(`Matrix fetch failed: HTTP ${legacy.status}`);
    // Keep the release sources in ignored analysis/ for reproducibility and inspection.
    // Never install, build or modify another checkout of material.
    await mkdir(resolve(root, 'analysis'), { recursive: true });
    const scratch = await mkdtemp(resolve(root, 'analysis/specs-sync-'));
    const archive = resolve(scratch, 'source.tgz');
    const source = resolve(scratch, 'source');
    await mkdir(source);
    const bytes = await (await get(`https://codeload.github.com/floor/material/tar.gz/${commit}`)).arrayBuffer();
    await writeFile(archive, new Uint8Array(bytes));
    await command(scratch, ['tar', '-xzf', archive, '--strip-components=1', '-C', source]);
    // readMatrix verifies component provenance; generateCoverage uses the tagged inventory and bindings.
    const exporter = `
      const { readMatrix } = await import(${JSON.stringify(pathToFileURL(resolve(source, 'scripts/conformance/matrix-store.ts')).href)});
      const { generateCoverage } = await import(${JSON.stringify(pathToFileURL(resolve(source, 'scripts/conformance/coverage.ts')).href)});
      const matrix = await readMatrix(${JSON.stringify(source)});
      await Bun.write(${JSON.stringify(resolve(scratch, 'matrix.json'))}, JSON.stringify(matrix, null, 2) + '\\n');
      await Bun.write(${JSON.stringify(resolve(scratch, 'coverage.json'))}, await generateCoverage(matrix));
    `;
    await command(source, [process.execPath, '-e', exporter]);
    matrix = JSON.parse(await readFile(resolve(scratch, 'matrix.json'), 'utf8'));
    coverage = JSON.parse(await readFile(resolve(scratch, 'coverage.json'), 'utf8'));
    console.log(`Specs sources retained at ${scratch}`);
  }
  const bundle = validateSpecsBundle(matrix, coverage, version);
  const source = {
    repository, tag, commit,
    matrix: `${raw}/${legacy.ok ? 'matrix.json' : 'matrix/index.json'}`,
    coverage: legacy.ok ? `${raw}/coverage.json` : `${repository}/blob/${commit}/scripts/conformance/coverage.ts`,
    date: 'The matrix publication metadata measured date; not the tag date.',
  };
  await mkdir(resolve(root, 'data/specs/coverage'), { recursive: true });
  await writeFile(resolve(root, `data/specs/${version}.json`), JSON.stringify({ ...bundle.matrix, source }, null, 2) + '\n');
  await writeFile(resolve(root, `data/specs/coverage/${version}.json`), JSON.stringify({ ...bundle.coverage, source }, null, 2) + '\n');
  console.log(`Specs: material ${version}, measured ${bundle.matrix.measured}, ${bundle.rows} rows, coverage ${bundle.coverage.totals.coveragePercent}% (${tag} at ${commit})`);
}
if (import.meta.main) await syncSpecs();
