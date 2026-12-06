import { test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { provenanceIntegrity, requireLockIntegrity } from '../src/server/preview-provenance';
const fixture = JSON.parse(readFileSync('test/fixtures/next-preview/material-3.17.2-attestations.json', 'utf8'));
const entry = fixture.attestations.find((item: { predicateType: string }) => item.predicateType === 'https://slsa.dev/provenance/v1');
const statement = JSON.parse(Buffer.from(entry.bundle.dsseEnvelope.payload, 'base64').toString());
const integrity = `sha512-${Buffer.from(statement.subject[0].digest.sha512, 'hex').toString('base64')}`;
const mutate = (change: (value: typeof statement) => void) => {
  const value = structuredClone(statement); change(value);
  return { attestations: [{ predicateType: entry.predicateType, bundle: { dsseEnvelope: { payload: Buffer.from(JSON.stringify(value)).toString('base64') } } }] };
};
test('real material 3.17.2 registry provenance binds repository, workflow, subject and digest', () => {
  expect(provenanceIntegrity(fixture, '3.17.2', integrity)).toBe(integrity);
});
test('wrong repository, workflow, subject, digest or missing provenance refuses', () => {
  for (const [change, message] of [
    [(s: typeof statement) => s.predicate.buildDefinition.externalParameters.workflow.repository = 'https://github.com/other/material', /repository/],
    [(s: typeof statement) => s.predicate.buildDefinition.externalParameters.workflow.path = '.github/workflows/other.yml', /workflow/],
    [(s: typeof statement) => s.subject[0].name = 'pkg:npm/other@3.17.2', /subject/],
    [(s: typeof statement) => s.subject[0].digest.sha512 = '0'.repeat(128), /integrity/],
  ] as const) expect(() => provenanceIntegrity(mutate(change), '3.17.2', integrity)).toThrow(message);
  expect(() => provenanceIntegrity({ attestations: [] }, '3.17.2', integrity)).toThrow('no SLSA');
});
test('next ref is allowed; installed version and lock integrity must still match exactly', () => {
  const next = mutate(s => { s.subject[0].name = 'pkg:npm/material@3.18.0-next.1'; s.predicate.buildDefinition.externalParameters.workflow.ref = 'refs/heads/next'; });
  expect(provenanceIntegrity(next, '3.18.0-next.1', integrity)).toBe(integrity);
  const lock = { workspaces: { '': { dependencies: { material: '3.18.0-next.1' } } }, packages: { material: ['material@3.18.0-next.1', '', {}, integrity] } };
  expect(() => requireLockIntegrity(JSON.stringify(lock), '3.18.0-next.1', integrity)).not.toThrow();
  lock.packages.material[3] = 'sha512-other';
  expect(() => requireLockIntegrity(JSON.stringify(lock), '3.18.0-next.1', integrity)).toThrow('integrity');
});
