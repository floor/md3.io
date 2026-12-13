import { expect, test } from 'bun:test';
import { requireSignoff, type ReviewComment } from '../scripts/check-release-signoff';

const head = 'a'.repeat(40);
const short = head.slice(0, 8);
const body = [
  '## Evidence', '', `Run on ${short}:`,
  '- `bun run typecheck`: clean',
  '- `bun test test/`: 634 pass, 0 fail',
  '- `bun run docs:check`: 64 pages, 0 failures',
  '- `bun run test:browser`: every task passed (exit 0)',
  '', '**Agent:** Claude Opus 5.5 · orchestrator',
].join('\n');
const comment = (id: number, decision = 'APPROVE', revision = short): ReviewComment => ({
  id, body: `${decision} on \`${revision}\`.\n\n**Agent:** Gemini Neon 4 · implementer`,
  author_association: 'MEMBER', user: { login: 'example', type: 'User' },
});
const signed = {
  head, body, trailers: ['Agent: Claude Opus 5.5 · orchestrator'],
  comments: [comment(1)], resolve: () => head, permission: () => 'write',
};
test('accepts a pinned four-gate receipt and a trusted cross-lab review', () => {
  expect(() => requireSignoff(signed)).not.toThrow();
});
test('accepts the candidate receipt with its build line before the four gates', () => {
  const withBuild = body.replace('- `bun run typecheck`', '- `bun run build`: clean\n- `bun run typecheck`');
  expect(() => requireSignoff({ ...signed, body: withBuild })).not.toThrow();
  expect(() => requireSignoff({ ...signed, body: withBuild.replace('build`: clean', 'build`: exit 1') })).toThrow('four passing gates');
});
test('refuses missing, stale, red, or quoted gates', () => {
  for (const receipt of [
    body.replace(short, 'bbbbbbbb'),
    body.replace('64 pages, 0 failures', '64 pages, 2 failures'),
    body.replace('exit 0', 'exit 1'),
    body.replace('bun run docs:check', 'bun run build'),
    `\`\`\`\n${body}\n\`\`\``,
  ]) expect(() => requireSignoff({ ...signed, body: receipt })).toThrow('four passing gates');
  expect(() => requireSignoff({ ...signed, resolve: () => '' })).toThrow('four passing gates');
});
test('refuses missing, stale, untrusted, same-lab or superseded approval', () => {
  for (const comments of [
    [],
    [comment(1, 'APPROVE', 'bbbbbbbb')],
    [{ ...comment(1), author_association: 'NONE' }],
    [{ ...comment(1), body: comment(1).body.replace('Gemini Neon 4', 'Claude Opus 5.5') }],
    [comment(2, 'CHANGES'), comment(1)],
  ]) expect(() => requireSignoff({ ...signed, comments })).toThrow('cross-lab APPROVE');
  expect(() => requireSignoff({ ...signed, permission: () => 'read' })).toThrow('cross-lab APPROVE');
  expect(() => requireSignoff({ ...signed, trailers: ['Agent: Gemini Neon 4 · implementer'] })).toThrow('cross-lab APPROVE');
  expect(() => requireSignoff({ ...signed, comments: [comment(1), comment(2, 'CHANGES'), comment(3)] })).not.toThrow();
});
