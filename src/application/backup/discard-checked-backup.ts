import type { DatabaseBackups } from "../ports";

export interface DiscardCheckedBackupDeps {
  readonly backups: DatabaseBackups;
}

/** „Abbrechen" after a check. No audit entry: nothing the register holds has changed. */
export async function discardCheckedBackup(deps: DiscardCheckedBackupDeps): Promise<void> {
  await deps.backups.discardCandidate();
}
