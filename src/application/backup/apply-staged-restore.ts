import { type RestoreFailureCode, safetyCopyFileName } from "@/domain/backup/backup";
import type { AuditLog, Clock, DatabaseBackups } from "../ports";

export interface ApplyStagedRestoreDeps {
  readonly backups: DatabaseBackups;
  readonly clock: Clock;
  readonly audit: AuditLog;
  readonly softwareVersion: string;
}

/** What the start-up swap did; the errors are handed back for the server log, never shown. */
export type StagedRestoreOutcome =
  | {
      readonly status: "restored";
      readonly safetyCopy: string;
      /** Why `backup.restored` is missing from the log, if it is — the restore itself stands. */
      readonly unrecorded: unknown;
    }
  | { readonly status: "failed"; readonly code: RestoreFailureCode; readonly cause: unknown };

/**
 * Swap a staged restore in at start-up, before anything has opened the register. The register it
 * replaces is copied aside first and never deleted: it is the one way back from a wrong file.
 *
 * A failure is noted beside the register with the step it happened in, and the staged file stays,
 * so the next start tries again. The audit entry goes into the register swapped in — the old
 * register's last word, that a restore was staged, survives in the safety copy.
 */
export async function applyStagedRestore(
  deps: ApplyStagedRestoreDeps,
): Promise<StagedRestoreOutcome | null> {
  if (!(await deps.backups.hasStagedRestore())) {
    return null;
  }
  const when = deps.clock.now();
  let step: RestoreFailureCode = "UNKNOWN";
  let safetyCopy: string;
  try {
    await deps.backups.clearRestoreFailure();
    safetyCopy = safetyCopyFileName(when, deps.softwareVersion);
    step = "SAFETY_COPY_FAILED";
    await deps.backups.preserveCurrent(safetyCopy);
    step = "SWAP_FAILED";
    await deps.backups.swapInStaged();
  } catch (cause: unknown) {
    await deps.backups.recordRestoreFailure({ code: step, at: when });
    return { status: "failed", code: step, cause };
  }
  let unrecorded: unknown = null;
  try {
    await deps.audit.append({
      what: "backup.restored",
      changedFields: [],
      when,
      why: `safetyCopy=${safetyCopy}`,
    });
  } catch (error: unknown) {
    unrecorded = error;
  }
  return { status: "restored", safetyCopy, unrecorded };
}
