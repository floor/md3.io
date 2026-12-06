import { readFileSync } from 'node:fs';
import { semver } from './preview-version';

const predicateType = 'https://slsa.dev/provenance/v1';
type Attestations = { attestations?: { predicateType?: string; bundle?: { dsseEnvelope?: { payload?: string } } }[] };
/** npm verifies provenance at publication. Check its registry-served statement over TLS;
 * this deliberately does not claim to verify the Sigstore signature again. */
export function provenanceIntegrity(document: unknown, version: string, registryIntegrity: string): string {
  if (!semver.test(version)) throw new Error('invalid material version');
  const entry = (document as Attestations | null)?.attestations?.find(item => item.predicateType === predicateType);
  const payload = entry?.bundle?.dsseEnvelope?.payload;
  if (!payload) throw new Error('no SLSA provenance');
  const statement = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'));
  if (statement.predicateType !== predicateType) throw new Error('wrong provenance predicate');
  const subject = statement.subject?.[0];
  if (subject?.name !== `pkg:npm/material@${version}`) throw new Error('wrong provenance subject');
  const workflow = statement.predicate?.buildDefinition?.externalParameters?.workflow;
  if (workflow?.repository !== 'https://github.com/floor/material') throw new Error('wrong provenance repository');
  if (workflow?.path !== '.github/workflows/publish.yml') throw new Error('wrong provenance workflow');
  const digest = subject.digest?.sha512;
  if (typeof digest !== 'string' || !/^[a-f0-9]{128}$/i.test(digest)) throw new Error('invalid provenance SHA-512 digest');
  const integrity = `sha512-${Buffer.from(digest, 'hex').toString('base64')}`;
  if (integrity !== registryIntegrity.trim()) throw new Error('registry integrity differs from provenance');
  return integrity;
}
export function requireLockIntegrity(lock: string, version: string, integrity: string): void {
  const document = Bun.JSONC.parse(lock) as {
    packages?: { material?: unknown[] };
    workspaces?: Record<string, { dependencies?: { material?: string } }>;
  } | null;
  const material = document?.packages?.material;
  if (material?.[0] !== `material@${version}` || material?.[3] !== integrity) throw new Error('installed lock integrity differs from provenance');
  if (document?.workspaces?.['']?.dependencies?.material !== version) throw new Error('material is not pinned exactly in the lock');
}
if (import.meta.main) {
  try {
    const [mode, version = '', integrity = '', file] = process.argv.slice(2);
    if (mode === 'verify') {
      if (!semver.test(version)) throw new Error('invalid material version');
      const response = await fetch(`https://registry.npmjs.org/-/npm/v1/attestations/material@${version}`, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error(`provenance registry HTTP ${response.status}`);
      console.log(provenanceIntegrity(await response.json(), version, integrity));
    } else if (mode === 'lock' && file) {
      requireLockIntegrity(readFileSync(file, 'utf8'), version, integrity);
      console.log('installed material integrity matches provenance');
    } else throw new Error('expected verify or lock');
  } catch (error) { console.error(`Refusing preview: ${String(error)}`); process.exitCode = 1; }
}
