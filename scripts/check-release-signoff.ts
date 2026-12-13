// Reviewer eligibility and lab families follow material/scripts/review-current.ts.
// md3.io signs the exact head, with an APPROVE comment and a separate gate receipt.
import { execFileSync } from 'node:child_process';

export const objectId = /^[a-f0-9]{40}$/;
const repository = 'floor/md3.io';
const families: Readonly<Record<string, string>> = {
  gpt: 'OpenAI', codex: 'OpenAI', gemini: 'Google', claude: 'Anthropic',
  grok: 'xAI', deepseek: 'DeepSeek', kimi: 'Moonshot',
};
const associations = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);
const permissions = new Set(['admin', 'maintain', 'write']);
const agentLine = /^(?:Agent:|\*\*Agent:\*\*)(?:[ \t]|$)/i;

function labOf(agent: string): string | undefined {
  const match = /^([\w][\w. -]*) · [A-Za-z][A-Za-z -]*$/.exec(agent);
  if (!match) return;
  const words = match[1]!.toLowerCase().split(/[ -]+/);
  const lab = Object.hasOwn(families, words[0]!) ? families[words[0]!] : undefined;
  if (lab && !words.some(word => Object.hasOwn(families, word) && families[word] !== lab)) return lab;
}

// Exclude fenced examples and HTML comments, which are not attestations.
function standaloneLines(body: string): string[] {
  const lines: string[] = [];
  let fence: string | undefined;
  for (const line of body.replace(/<!--[^]*?(?:-->|$)/g, '').trimEnd().split(/\r?\n/)) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (!fence) {
      if (marker) fence = marker[1];
      else lines.push(line);
    } else if (marker && marker[1]!.startsWith(fence) && !marker[2]!.trim()) {
      fence = undefined;
    }
  }
  return lines;
}

function finalLab(lines: string[], markdown: boolean): string | undefined {
  const declarations = lines.filter(line => agentLine.test(line));
  const last = declarations[0];
  const prefix = markdown ? '**Agent:** ' : 'Agent: ';
  if (declarations.length === 1 && last === lines.at(-1) && last?.startsWith(prefix)) {
    return labOf(last.slice(prefix.length));
  }
}

const names = ['typecheck', 'test test/', 'docs:check', 'test:browser'] as const;
const gateLine = /^\s*[-*] ?`bun (?:run )?(build|typecheck|test test\/?|docs:check|test:browser)`\s*:\s*(.+)$/i;
const receiptHead = /^(?:Run|(?:Four )?Gates|Checks) on `?([0-9a-f]{8,40})`?:$/i;
const approvalLine = /^APPROVE on `?([a-f0-9]{8,40})`?\.?$/i;
// A veto can include a reason on the same line. Keep the SHA boundary so a
// longer token cannot be mistaken for an abbreviation of the current head.
const changesLine = /^ {0,3}CHANGES(?:[ \t]+requested)?[ \t]+(?:on|at)[ \t]+`?([a-f0-9]{8,40})(?![a-z0-9])/i;
const negative = /(?:\b[1-9]\d*\s+(?:fail(?:ure)?s?|failed|errors?|skipped)\b|\b(?:fail(?:ed|ure)?|red|not (?:run|clean|pass(?:ed)?)|pending|skip(?:ped)?|exit\s+[1-9]\d*)\b)/gi;

function successful(result: string): boolean {
  const withoutZero = result.replace(/\b0\s+(?:fail(?:ure)?s?|errors?|skipped)\b/gi, '');
  return !withoutZero.match(negative) && /\b(?:clean|pass(?:ed)?|green|exit 0|0\s+fail(?:ure)?s?)\b/i.test(result);
}

function hasFourGates(body: string, matchesHead: (token: string) => boolean): boolean {
  const lines = standaloneLines(body);
  const starts = lines.flatMap((line, index) => receiptHead.test(line) ? [index] : []);
  if (starts.length === 0) return false;
  const start = starts.at(-1)!;
  const match = receiptHead.exec(lines[start]!);
  if (!match || !matchesHead(match[1]!)) return false;
  const recorded = new Map<string, boolean>();
  for (const line of lines.slice(start + 1)) {
    if (!line.trim()) {
      if (recorded.size > 0) break;
      continue;
    }
    const gate = gateLine.exec(line);
    if (!gate) break;
    const name = gate[1]!.replace(/^test test$/, 'test test/');
    if (recorded.has(name)) return false;
    recorded.set(name, successful(gate[2]!));
  }
  return recorded.get('build') !== false && names.every(name => recorded.get(name) === true);
}

export type ReviewComment = {
  id: number;
  body: string;
  author_association: string;
  user?: { login: string; type: string };
};

export function requireSignoff(input: {
  head: string;
  body: string;
  trailers: string[];
  comments: ReviewComment[];
  permission: (login: string) => string;
  resolve: (abbreviation: string) => string;
}): void {
  if (!objectId.test(input.head)) throw new Error('Invalid PR head.');
  const matchesHead = (token: string) => input.head.startsWith(token)
    && (token === input.head || input.resolve(token) === input.head);
  if (!hasFourGates(input.body, matchesHead)) throw new Error('The PR body needs four passing gates under a receipt for its exact head.');
  const authorLines = standaloneLines(input.body);
  const author = input.body.trimEnd().endsWith(authorLines.at(-1) ?? '') && finalLab(authorLines, true);
  if (!author || !input.trailers.length) throw new Error('The PR needs a final Agent line and signed commits.');
  const authors = new Set([author]);
  for (const trailer of input.trailers) {
    const lab = finalLab(trailer.trimEnd().split(/\r?\n/), false);
    if (!lab) throw new Error('Each PR commit needs one recognizable Agent trailer.');
    authors.add(lab);
  }
  const access = new Map<string, string>();
  let approved = false;
  for (const comment of [...input.comments].sort((a, b) => a.id - b.id)) {
    const lines = standaloneLines(comment.body);
    const approval = approvalLine.exec(lines[0] ?? '')?.[1];
    const veto = lines.some(line => {
      const revision = changesLine.exec(line)?.[1];
      return revision !== undefined && matchesHead(revision.toLowerCase());
    });
    const user = comment.user;
    if ((!veto && !(approval && matchesHead(approval))) || !Number.isSafeInteger(comment.id) || comment.id <= 0
      || user?.type !== 'User' || !/^[a-z0-9][a-z0-9-]*$/i.test(user.login)
      || !associations.has(comment.author_association)) continue;
    if (!access.has(user.login)) access.set(user.login, input.permission(user.login));
    if (!permissions.has(access.get(user.login)!)) continue;
    if (veto) approved = false;
    else {
      const lab = finalLab(lines, true);
      if (lab && comment.body.trimEnd().endsWith(lines.at(-1) ?? '') && !authors.has(lab)) approved = true;
    }
  }
  if (!approved) throw new Error('No current cross-lab APPROVE for the exact PR head, or a later CHANGES supersedes it.');
}

function command(program: string, args: string[]): string {
  return execFileSync(program, args, { encoding: 'utf8', timeout: 60_000, maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function checkReleaseSignoff(pr: number, head: string): void {
  if (!Number.isSafeInteger(pr) || pr < 1 || !objectId.test(head)) throw new Error('Expected a PR number and a full Git head SHA.');
  const endpoint = `repos/${repository}`;
  const detail = JSON.parse(command('gh', ['api', `${endpoint}/pulls/${pr}`]));
  if (detail.head.sha !== head || !objectId.test(detail.base.sha)) throw new Error('The PR base or head could not be verified.');
  const comments: ReviewComment[] = JSON.parse(command('gh', ['api', '--paginate', '--slurp', `${endpoint}/issues/${pr}/comments?per_page=100`])).flat();
  const commits = command('git', ['rev-list', `${detail.base.sha}..${head}`]).split(/\s+/).filter(Boolean);
  requireSignoff({
    head, body: detail.body ?? '', comments,
    trailers: commits.map(sha => command('git', ['show', '-s', '--format=%(trailers:key=Agent,only)', sha])),
    permission: login => JSON.parse(command('gh', ['api', `${endpoint}/collaborators/${login}/permission`])).permission,
    resolve: short => {
      try { return command('git', ['rev-parse', '--verify', `${short}^{commit}`]); }
      catch { return ''; }
    },
  });
}

if (import.meta.main) {
  try {
    checkReleaseSignoff(Number(process.argv[2]), process.argv[3] ?? '');
    console.log(`PR #${process.argv[2]} has all four gates and a cross-lab approval at ${process.argv[3]}.`);
  } catch (error) {
    console.error(`Release signoff refused. ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  }
}
