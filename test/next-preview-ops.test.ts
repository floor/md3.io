import { test, expect } from 'bun:test';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

for (const name of ['next-preview-root.sh', 'next-preview-root-undo.sh']) test(`${name}: Bash syntax only, never execute setup`, async () => {
  const child = Bun.spawn(['bash', '-n', `ops/${name}`], { stdout: 'pipe', stderr: 'pipe' });
  const [code, error] = await Promise.all([child.exited, new Response(child.stderr).text()]);
  expect(code).toBe(0);
  expect(error).toBe('');
});
test('preview nginx block follows the existing proxy conventions', () => {
  const script = readFileSync('ops/next-preview-root.sh', 'utf8');
  const nginx = script.split("<<'NGINX'\n")[1]?.split('\nNGINX')[0] ?? '';
  for (const line of ['server_name next.md3.io;', 'proxy_pass http://127.0.0.1:4301;', 'include /etc/nginx/cloudflare/real-ip.conf;', 'proxy_http_version 1.1;', 'proxy_set_header Host              $host;', 'proxy_set_header X-Forwarded-Proto $scheme;']) expect(nginx).toContain(line);
  for (const header of ['X-Frame-Options', 'X-Content-Type-Options', 'Referrer-Policy']) expect(nginx).toMatch(new RegExp(`add_header ${header}[^;]+always;`));
  expect(nginx).toContain('location ^~ /.well-known/acme-challenge/ { allow all; }');
  expect(nginx).not.toContain('4300');
  expect(script).toContain('/etc/letsencrypt/renewal/next.md3.io.conf');
  expect(script).toContain('production\nnginx -t\npreview_http\npreview_https');
  for (const guard of ['! -L', 'grep -Rqsw', '--non-interactive', '--agree-tos', '--account', 'trap', 'rollback', 'readlink']) expect(script).toContain(guard);
  expect(nginx).not.toMatch(/server_name\s+md3\.io;/);
  expect(script).toContain('[[ $EUID -eq 0 ]]');
  expect(script).toContain('certbot --nginx --non-interactive --agree-tos --account "$account" --cert-name next.md3.io --redirect -d next.md3.io');
  const undo = readFileSync('ops/next-preview-root-undo.sh', 'utf8');
  expect(undo).toContain('link=/etc/nginx/sites-enabled/next.md3.io.conf');
  expect(undo).not.toMatch(/^certbot delete/m);
});
for (const name of ['next-preview-root.sh', 'next-preview-root-undo.sh']) test(`${name}: a cut download runs nothing, and the run line checks the file first`, async () => {
  const script = readFileSync(`ops/${name}`, 'utf8');
  // The whole body is one function, called only on the file's last line.
  expect(script.trimEnd().endsWith('}\nmain "$@"')).toBe(true);
  expect(script).toContain('set -euo pipefail\nmain() {');
  // The owner's line: root downloads to its own file, checks the hash, runs that same file.
  expect(script).toContain(`# ${launcher(name)}`);
  // Any cut point before the last line defines main and never calls it.
  const cut = script.slice(0, script.lastIndexOf('main "$@"'));
  const child = Bun.spawn(['bash', '-c', `${cut}\necho ran-nothing`], { stdout: 'pipe', stderr: 'pipe' });
  const [code, out] = await Promise.all([child.exited, new Response(child.stdout).text()]);
  expect(code).toBe(0);
  expect(out.trim()).toBe('ran-nothing');
});
// The owner's line as the scripts' headers give it, before its sha and hash are filled in.
function launcher(name: string): string {
  return `sudo bash -c 'set -euo pipefail; f=$(mktemp); trap "rm -f -- $f" EXIT; curl -fsSL -o "$f" https://raw.githubusercontent.com/floor/md3.io/<merge-sha>/ops/${name}; echo "<sha256>  $f" | sha256sum -c -; bash "$f"'`;
}
// The same line without sudo, against a local file: its exit status is the script's, and nothing runs unless the
// download succeeds and the hash matches.
async function launch(body: string, hash: string, url?: string): Promise<{ code: number; out: string }> {
  const dir = mkdtempSync(join(tmpdir(), 'launcher-'));
  const file = join(dir, 'script.sh');
  writeFileSync(file, body);
  const line = launcher('next-preview-root.sh').replace(/^sudo bash -c '/, '').replace(/'$/, '')
    .replace('https://raw.githubusercontent.com/floor/md3.io/<merge-sha>/ops/next-preview-root.sh', url ?? `file://${file}`)
    .replace('<sha256>', hash);
  const child = Bun.spawn(['bash', '-c', line], { stdout: 'pipe', stderr: 'pipe' });
  const [code, out] = await Promise.all([child.exited, new Response(child.stdout).text()]);
  return { code, out: out.trim().split('\n').filter(line => !line.endsWith(': OK')).join('\n') };
}
const sha256 = (text: string) => new Bun.CryptoHasher('sha256').update(text).digest('hex');
test('the launcher keeps the script exit status and runs nothing on a failed fetch or a wrong hash', async () => {
  const failing = 'echo ran\nexit 2\n';
  expect(await launch(failing, sha256(failing))).toEqual({ code: 2, out: 'ran' });
  const fine = 'echo ran\n';
  expect(await launch(fine, sha256(fine))).toEqual({ code: 0, out: 'ran' });
  const wrong = await launch(fine, sha256('something else'));
  expect(wrong.code).not.toBe(0);
  expect(wrong.out).not.toContain('ran');
  const missing = await launch(fine, sha256(fine), 'file:///nonexistent/next-preview-root.sh');
  expect(missing.code).not.toBe(0);
  expect(missing.out).toBe('');
});
test('setup ends with a public gate that fails when either site is not 200', () => {
  const script = readFileSync('ops/next-preview-root.sh', 'utf8');
  expect(script).toContain('if [[ $public_next = 200 && $public_production = 200 ]]; then');
  expect(script).toMatch(/check Cloudflare before announcing the preview\.' >&2\n  exit 2/);
});
