import { BackupCandidateChanged, RestoreDuringRunningSession } from "@/domain/errors";
import type {
  AuditLog,
  Clock,
  DatabaseBackups,
  DistributionSessionRepository,
  ProcessControl,
} from "../ports";

export interface StagedRestore {
  /** The start that is ending — the browser waits for a different one. */
  readonly restartingFrom: string;
  /** `false` when nothing will start the software again by itself. */
  readonly supervised: boolean;
}

export interface StageRestoreDeps {
  readonly backups: DatabaseBackups;
  readonly clock: Clock;
  readonly audit: AuditLog;
  readonly process: ProcessControl;
  readonly sessions: DistributionSessionRepository;
}

/**
 * Stage the backup `checkBackup` checked for the next start, then restart the software. It is not
 * checked again: the token proves it is the same bytes. The register itself is not touched here:
 * it is swapped at the next start, so nothing written in between could be lost by a live swap.
 *
 * @throws {RestoreDuringRunningSession} if a distribution session is running; asked first, since
 *   no file could be restored then.
 * @throws {BackupCandidateChanged} if no candidate waits or it is not the one `token` names.
 */
export async function stageRestore(deps: StageRestoreDeps, token: string): Promise<StagedRestore> {
  if ((await deps.sessions.findRunning()) !== null) {
    throw new RestoreDuringRunningSession();
  }
  if ((await deps.backups.candidateToken()) !== token) {
    throw new BackupCandidateChanged();
  }
  await deps.backups.stageCandidate();

  await deps.audit.append({
    what: "backup.restoreStaged",
    changedFields: [],
    when: deps.clock.now(),
    why: `token=${token}`,
  });
  deps.process.restartSoon();
  return { restartingFrom: deps.process.bootId, supervised: deps.process.supervised };
}
