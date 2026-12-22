import type { AuditLog, Clock } from "../ports";

export interface RecordBackupReceivedDeps {
  readonly clock: Clock;
  readonly audit: AuditLog;
}

/** The browser holds the whole backup `fileName`: from now on it is what „Letzte Sicherung" reads. */
export async function recordBackupReceived(
  deps: RecordBackupReceivedDeps,
  fileName: string,
): Promise<void> {
  await deps.audit.append({
    what: "backup.created",
    changedFields: [],
    when: deps.clock.now(),
    why: `file=${fileName}`,
  });
}
