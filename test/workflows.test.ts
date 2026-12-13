import { expect, test } from 'bun:test';
import { readdir, readFile } from 'node:fs/promises';

const workflowDirectory = new URL('../.github/workflows/', import.meta.url);
const forbiddenTriggers = ['pull_request_target', 'schedule'];

function checkWorkflowTriggers(source: string, filename: string): void {
  const workflow = Bun.YAML.parse(source) as { on?: unknown } | null;
  const on = workflow?.on;
  const triggers = typeof on === 'string' ? [on] : Array.isArray(on) ? on
    : on && typeof on === 'object' ? Object.keys(on) : null;
  if (!triggers) throw new Error(`${filename} has no valid workflow triggers`);

  const forbidden = forbiddenTriggers.filter(trigger => triggers.includes(trigger));
  if (forbidden.length) {
    throw new Error(`${filename} uses forbidden workflow triggers: ${forbidden.join(', ')}`);
  }
}

test('workflows use neither pull_request_target nor schedule', async () => {
  const files = (await readdir(workflowDirectory)).filter(file => /\.ya?ml$/.test(file));
  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    const source = await readFile(new URL(file, workflowDirectory), 'utf8');
    checkWorkflowTriggers(source, file);
  }
});

test.each(forbiddenTriggers)('rejects %s in scalar, sequence, and mapping form', trigger => {
  for (const source of [
    `on: ${trigger}`,
    `on: [pull_request, ${trigger}]`,
    `on:\n  pull_request:\n  ${trigger}:`,
  ]) {
    expect(() => checkWorkflowTriggers(source, 'inline.yml')).toThrow(
      `inline.yml uses forbidden workflow triggers: ${trigger}`,
    );
  }
});
