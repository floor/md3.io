import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { checkReleaseSignoff, objectId } from './check-release-signoff';

const repository = 'floor/md3.io';
const endpoint = `repos/${repository}`;
const integrityPattern = /^sha512-[A-Za-z0-9+/]{86}==$/;
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-next\.(0|[1-9]\d*))?$/;

type Version = { version: string; distTag: 'latest' | 'next'; integrity?: string };
type Release = Version & { branch: string; base: 'main' | 'next'; site: 'stable' | 'next' };
type Pull = {
  number: number;
  state: string;
  draft: boolean;
  base: { ref: string; sha: string; repo: { full_name: string } };
  head: { ref: string; sha: string; repo: { full_name: string } | null };
};

export function releaseFromEvent(name: string | undefined, event: {
  action?: string; inputs?: Partial<Version>; client_payload?: Partial<Version>;
}): Release {
  const dispatched = name === 'repository_dispatch' && event.action === 'material-published';
  const payload = dispatched ? event.client_payload : name === 'workflow_dispatch' ? event.inputs : undefined;
  const { version, distTag, integrity } = payload ?? {};
  if (typeof version !== 'string' || !versionPattern.test(version)) throw new Error('Unsupported published version or event.');
  const preview = version.includes('-next.');
  if (distTag !== (preview ? 'next' : 'latest')) throw new Error('The publication tag does not match the release version.');
  if (dispatched && (typeof integrity !== 'string' || !integrityPattern.test(integrity))) {
    throw new Error('The publication payload needs npm SHA-512 integrity.');
  }
  return { version, distTag, integrity: dispatched ? integrity : undefined, branch: `chore/material-${version}`,
    base: preview ? 'next' : 'main', site: preview ? 'next' : 'stable' };
}

export function requireRegistryLock(manifest: string, lockText: string, version: string, integrity: string): void {
  const lock = Bun.JSONC.parse(lockText) as {
    workspaces?: { '': { dependencies?: { material?: string } } };
    packages?: { material?: unknown };
  };
  const entry = lock.packages?.material;
  if (JSON.parse(manifest).dependencies?.material !== version || lock.workspaces?.['']?.dependencies?.material !== version
    || !Array.isArray(entry) || entry.length !== 4 || entry[0] !== `material@${version}` || entry[1] !== ''
    || !integrityPattern.test(integrity) || entry[3] !== integrity) {
    throw new Error('The reviewed registry lock and manifest do not match the published material package.');
  }
}

function run(program: string, args: string[], input?: string, overrides?: NodeJS.ProcessEnv) {
  return spawnSync(program, args, {
    encoding: 'utf8', input, env: { ...process.env, ...overrides, GIT_TERMINAL_PROMPT: '0', GIT_NO_REPLACE_OBJECTS: '1' },
    timeout: program === 'bash' ? 10 * 60_000 : 60_000, maxBuffer: 8 * 1024 * 1024,
  });
}
function output(reason: string, program: string, args: string[], input?: string, overrides?: NodeJS.ProcessEnv): string {
  const result = run(program, args, input, overrides);
  if (result.status !== 0) throw new Error(reason);
  return result.stdout.trim();
}
function api<T>(resource: string, method?: 'PUT' | 'POST', fields?: Record<string, unknown>): T {
  const args = method ? ['-X', method, '--input', '-'] : [];
  return JSON.parse(output('GitHub API request failed.', 'gh', ['api', resource, ...args], fields && JSON.stringify(fields)));
}
function git(...args: string[]): string {
  return output(`Could not verify the release with git ${args[0]}.`, 'git', args);
}
function requirePinnedPr(pr: Pull, release: Release, head: string): void {
  if (pr.state !== 'open' || pr.draft || pr.head.repo?.full_name !== repository || pr.head.ref !== release.branch
    || pr.base.repo.full_name !== repository || pr.base.ref !== release.base || pr.head.sha !== head
    || !objectId.test(head) || !objectId.test(pr.base.sha)) {
    throw new Error('Expected an open, ready release PR from the exact branch and head into the intended base.');
  }
}
async function publishedIntegrity(release: Release): Promise<string> {
  const response = await fetch(`https://registry.npmjs.org/material/${release.distTag}`, { signal: AbortSignal.timeout(15_000), redirect: 'error' });
  if (!response.ok) throw new Error('Could not read the npm distribution tag.');
  const published = await response.json() as { version?: string; dist?: { integrity?: string } };
  const integrity = published.dist?.integrity;
  if (published.version !== release.version || typeof integrity !== 'string' || !integrityPattern.test(integrity)
    || (release.integrity !== undefined && release.integrity !== integrity)) {
    throw new Error('The npm tag and integrity do not match the publication event.');
  }
  return integrity;
}
async function optionalPurge(site: Release['site']): Promise<(() => Promise<void>) | undefined> {
  let token: string;
  try { token = (await readFile(join(homedir(), '.config/md3io/cloudflare-purge-token'), 'utf8')).trim(); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw new Error('Could not read the Cloudflare purge token.');
  }
  const zone = process.env.CLOUDFLARE_ZONE_ID;
  if (!zone || !/^[a-f0-9]{32}$/i.test(zone) || !/^[\w.-]+$/.test(token)) {
    throw new Error('Cloudflare purge is configured without a valid token or zone ID.');
  }
  return async () => {
    const response = await fetch(`https://api.cloudflare.com/client/v4/zones/${zone}/purge_cache`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15_000),
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ hosts: [site === 'next' ? 'next.md3.io' : 'md3.io'] }),
    });
    const data = await response.json() as { success?: boolean };
    if (!response.ok || data.success !== true) throw new Error('Cloudflare did not confirm the purge.');
  };
}
function deploy(sha: string, site: Release['site']): void {
  const call = (action: 'switch' | 'prebuild') => run('bash', ['scripts/deploy.sh', action, sha], undefined, {
    DEPLOY_SITE: site, DRY_RUN: '', MATERIAL_TARBALL: '',
  });
  const activation = call('switch');
  if (activation.status === 3) {
    if (call('prebuild').status !== 0) throw new Error('The merged commit could not be pre-built.');
    if (call('switch').status === 0) return;
  } else if (activation.status === 0) return;
  throw new Error('Release activation refused or failed its health checks.');
}

async function materialPublished(release: Release): Promise<void> {
  let pr: Pull | undefined;
  let merged: string | undefined;
  let live = false;
  const timings: string[] = [];
  let phase = 'Find release PR';
  let started = performance.now();
  function done(next: string) {
    timings.push(`- ${phase}: ${((performance.now() - started) / 1000).toFixed(1)} s`);
    phase = next;
    started = performance.now();
  }
  let conclusion: string;
  try {
    const headFilter = encodeURIComponent(`floor:${release.branch}`);
    const open = api<Pull[]>(`${endpoint}/pulls?state=open&head=${headFilter}`);
    const matches = open.filter(candidate => candidate.base.ref === release.base);
    if (matches.length !== 1) {
      if (open.length === 1) pr = open[0];
      throw new Error('Expected one release PR for the version and target branch.');
    }
    pr = matches[0]!;
    const head = pr.head.sha;
    requirePinnedPr(pr, release, head);
    const prApi = `${endpoint}/pulls/${pr.number}`;
    done('Verify npm package');
    git('fetch', '--no-tags', 'origin',
      `+refs/heads/${release.base}:refs/remotes/origin/${release.base}`,
      `+refs/pull/${pr.number}/head:refs/md3io-release/candidate`);
    const base = git('rev-parse', `refs/remotes/origin/${release.base}`);
    if (base !== pr.base.sha || git('rev-parse', 'refs/md3io-release/candidate') !== head) {
      throw new Error('Release branch or base moved during verification.');
    }
    const integrity = await publishedIntegrity(release);
    requireRegistryLock(git('show', `${head}:package.json`), git('show', `${head}:bun.lock`), release.version, integrity);
    const tree = git('rev-parse', `${head}^{tree}`);
    if (git('merge-tree', '--write-tree', base, head) !== tree) {
      throw new Error('The merge would differ from the gated tree. Update the release PR and rerun the gates.');
    }
    git('update-ref', `refs/heads/${release.branch}`, head);
    output('The release-candidate registry verifier refused the package.', 'bun', ['run', 'material:rc', '--verify', release.version], undefined, {
      MATERIAL_RC_VERIFY_HEAD: head,
    });
    const purge = await optionalPurge(release.site);
    done('Verify release signoff');
    checkReleaseSignoff(pr.number, head);

    done('Merge pinned commit');
    const current = api<Pull>(prApi);
    requirePinnedPr(current, release, head);
    if (current.base.sha !== base) throw new Error('The target branch moved before the pinned merge.');
    const result = api<{ merged: boolean; sha: string }>(`${prApi}/merge`, 'PUT', {
      sha: head, merge_method: 'merge',
    });
    if (!result.merged || !objectId.test(result.sha)) throw new Error('GitHub refused the pinned merge.');
    merged = result.sha;
    git('fetch', '--no-tags', 'origin', `+refs/heads/${release.base}:refs/remotes/origin/${release.base}`);
    if (git('rev-parse', `refs/remotes/origin/${release.base}`) !== merged
      || git('show', '-s', '--format=%P', merged) !== `${base} ${head}`
      || git('rev-parse', `${merged}^{tree}`) !== tree) {
      throw new Error('The merged commit is not the expected target tip and gated tree.');
    }

    done('Activate release');
    deploy(merged, release.site);
    live = true;
    if (purge) {
      done('Purge cache');
      await purge();
    }
    done('Report');
    conclusion = `material ${release.version} deployed from \`${merged}\`.${purge ? '' : ' Cache purge was not configured.'}`;
  } catch (error) {
    const failed = phase;
    done('Report');
    const reason = error instanceof Error ? error.message : 'Unexpected release failure.';
    conclusion = live ? `Release is live at \`${merged}\`. ${reason}`
      : `Release halted in ${failed}. ${reason}${merged ? ` Merged as \`${merged}\`.` : ''}`;
    process.exitCode = 1;
  }
  console.log(conclusion);
  if (pr) api(`${endpoint}/issues/${pr.number}/comments`, 'POST', { body: `${conclusion}\n\n${timings.join('\n')}` });
}

if (import.meta.main) {
  try {
    if (process.env.GITHUB_REPOSITORY !== repository || process.env.GITHUB_REF !== 'refs/heads/main') {
      throw new Error('Release workflow requires the repository’s main ref.');
    }
    const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH!, 'utf8'));
    await materialPublished(releaseFromEvent(process.env.GITHUB_EVENT_NAME, event));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Unexpected release failure.');
    process.exitCode = 1;
  }
}
