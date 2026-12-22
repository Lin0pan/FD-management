import type { DatabaseBackups, ProcessControl, RestoreFailure } from "../ports";

export interface ReadRestoreStatusDeps {
  readonly backups: DatabaseBackups;
  readonly process: ProcessControl;
}

export interface RestoreStatus {
  readonly bootId: string;
  /** A restore waits for the next start — still `true` after a restart means the swap failed. */
  readonly staged: boolean;
  /** Why the last start could not swap it in; `null` while nothing waits, whatever note is left. */
  readonly failure: RestoreFailure | null;
}

/**
 * What the browser polls while the software restarts after a restore has been staged, and what the
 * settings screen shows on every visit until a waiting restore is swapped in or discarded.
 */
export async function readRestoreStatus(deps: ReadRestoreStatusDeps): Promise<RestoreStatus> {
  const staged = await deps.backups.hasStagedRestore();
  return {
    bootId: deps.process.bootId,
    staged,
    failure: staged ? await deps.backups.restoreFailure() : null,
  };
}
