import { lstatSync } from 'node:fs';

/** Cleanup is best effort: retain the artifact and report its path if no trash tool works.
 *  It must never mask an install failure or turn successful gates into a failure. */
export function cleanupCandidatePath(path: string, tools: {
  which?: (name: string) => string | null;
  run?: (command: string[]) => { exitCode: number };
  warn?: (message: string) => void;
} = {}): void {
  const warn = tools.warn ?? console.warn;
  try {
    if (!lstatSync(path, { throwIfNoEntry: false })) return;
    const which = tools.which ?? ((name: string) => Bun.which(name));
    const run = tools.run ?? ((command: string[]) => Bun.spawnSync(command, { stdout: 'pipe', stderr: 'pipe' }));
    for (const name of ['trash', 'gio']) {
      const executable = which(name);
      if (!executable) continue;
      try {
        if (run(name === 'gio' ? [executable, 'trash', path] : [executable, path]).exitCode === 0) return;
      } catch { /* Try the next available trash tool. */ }
    }
  } catch { /* A cleanup lookup failure must also preserve the original result. */ }
  warn(`material:rc: cleanup unavailable or failed; retained artifact at ${path}`);
}

if (import.meta.main) {
  for (const path of process.argv.slice(2)) cleanupCandidatePath(path);
}
