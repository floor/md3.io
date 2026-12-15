import { execFileSync } from 'node:child_process';
import { lstatSync, realpathSync } from 'node:fs';
import {
  fetchMaterialNext, isAncestor, materialNextClone, materialNextState, materialSha,
  readMaterialState, requireClone, writeMaterialState,
} from './material-next-ref';

const checkout = '/home/floor/md3.io-next';
const updater = `${checkout}/scripts/preview-next.sh`;

if (import.meta.main) {
  try {
    const event = process.env.GITHUB_EVENT_NAME;
    if (process.env.GITHUB_REPOSITORY !== 'floor/md3.io' || process.env.GITHUB_REF !== 'refs/heads/main'
      || (event !== 'repository_dispatch' && event !== 'workflow_dispatch')) {
      throw new Error('Expected a preview dispatch on floor/md3.io main.');
    }
    const sha = materialSha(process.env.MATERIAL_NEXT_SHA);
    requireClone(checkout, /^(https:\/\/github\.com\/floor\/md3\.io|git@github\.com:floor\/md3\.io)(\.git)?$/);
    if (!lstatSync(updater).isFile() || realpathSync(updater) !== updater) throw new Error('Expected the regular preview updater.');
    fetchMaterialNext(materialNextClone, sha);
    const previous = readMaterialState(materialNextState);
    if (event === 'repository_dispatch' && previous && previous !== sha && isAncestor(materialNextClone, sha, previous)) {
      console.log('Ignoring a dispatch older than the recorded material revision.');
    } else {
      writeMaterialState(materialNextState, sha);
      console.log(`Recorded material next ${sha}.`);
      // The updater holds the same lock as its periodic loop. A concurrent pass can
      // finish on the prior input and the next pass will apply the recorded revision.
      execFileSync('/bin/bash', [updater], {
        cwd: checkout, stdio: 'inherit',
        env: { ...process.env, BASH_ENV: '', DRY_RUN: '', PREVIEW_DIR: checkout },
      });
    }
  } catch (error) {
    console.error(`Preview dispatch refused: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
