import { compareMigrationHistories } from "@/domain/backup/backup";
import {
  BackupCandidateChanged,
  BackupDamaged,
  BackupFromNewerVersion,
  BackupIncompatible,
  BackupNeedsMigrationTool,
  BackupNotADatabase,
} from "@/domain/errors";
import type { CandidateSummary, DatabaseBackups, DistributionSessionRepository } from "../ports";

export interface CheckBackupDeps {
  readonly backups: DatabaseBackups;
  readonly sessions: DistributionSessionRepository;
}

export interface BackupCheck extends CandidateSummary {
  readonly migrationsApplied: number;
  /** Names exactly this candidate; `stageRestore` refuses any other. */
  readonly token: string;
  /** A restore would be refused now (`RestoreDuringRunningSession`); checking is not. */
  readonly sessionRunning: boolean;
}

/**
 * Take a file offered for a restore as the candidate, check it and bring it up to this version, and
 * say what it holds. Writes nothing to the log and leaves the register and any staged restore
 * alone, so checking is a drill DF can run on their only installation.
 *
 * @throws {BackupNotADatabase} if the file is not SQLite or has no migration history.
 * @throws {BackupDamaged} if it fails the integrity check or a migration in it never finished.
 * @throws {BackupFromNewerVersion} if it carries migrations this software does not know.
 * @throws {BackupIncompatible} if its migration history parted from this software's.
 * @throws {BackupNeedsMigrationTool} if it is older and this installation cannot migrate it.
 * @throws {BackupMigrationFailed} if bringing an older backup up failed.
 * @throws {BackupCandidateChanged} if another tab discarded the candidate while it was checked.
 */
export async function checkBackup(
  deps: CheckBackupDeps,
  content: Uint8Array,
): Promise<BackupCheck> {
  await deps.backups.receiveCandidate(content);
  try {
    const migrationsApplied = await checkAndMigrate(deps.backups);
    const summary = await deps.backups.summariseCandidate();
    // Last: reading the summary opens the file, and the token is of the bytes that will be staged.
    const token = await deps.backups.candidateToken();
    if (token === null) {
      throw new BackupCandidateChanged();
    }
    const sessionRunning = (await deps.sessions.findRunning()) !== null;
    return { ...summary, migrationsApplied, token, sessionRunning };
  } catch (error: unknown) {
    await deps.backups.discardCandidate();
    throw error;
  }
}

async function checkAndMigrate(backups: DatabaseBackups): Promise<number> {
  const inspection = await backups.inspectCandidate();
  if (inspection === null) {
    throw new BackupNotADatabase();
  }
  if (!inspection.intact) {
    throw new BackupDamaged();
  }
  const comparison = compareMigrationHistories(
    inspection.migrations,
    await backups.softwareMigrations(),
  );
  switch (comparison.kind) {
    case "FOREIGN":
      throw new BackupNotADatabase();
    case "AHEAD":
      throw new BackupFromNewerVersion();
    case "DIVERGED":
      throw new BackupIncompatible();
    case "BEHIND":
      if (!(await backups.canMigrate())) {
        throw new BackupNeedsMigrationTool();
      }
      await backups.migrateCandidate();
      return comparison.missing.length;
    case "CURRENT":
      return 0;
  }
}
