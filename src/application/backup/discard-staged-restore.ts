import type { AuditLog, Clock, DatabaseBackups } from "../ports";

export interface DiscardStagedRestoreDeps {
  readonly backups: DatabaseBackups;
  readonly audit: AuditLog;
  readonly clock: Clock;
}

/**
 * „Wartende Sicherung verwerfen": the next start swaps nothing in, and the failure note goes with
 * the file. Logged only when a restore was waiting, so a second tab's click writes no second entry.
 */
export async function discardStagedRestore(deps: DiscardStagedRestoreDeps): Promise<void> {
  const waiting = await deps.backups.hasStagedRestore();
  const failure = await deps.backups.restoreFailure();
  await deps.backups.discardStaged();
  await deps.backups.clearRestoreFailure();
  if (waiting) {
    await deps.audit.append({
      what: "backup.restoreDiscarded",
      changedFields: [],
      when: deps.clock.now(),
      why: failure === null ? "" : `failure=${failure.code}`,
    });
  }
}
