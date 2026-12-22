import { backupFileName, compareMigrationHistories } from "@/domain/backup/backup";
import { BackupVerificationFailed } from "@/domain/errors";
import type { Clock, DatabaseBackups } from "../ports";

export interface CreateBackupDeps {
  readonly backups: DatabaseBackups;
  readonly clock: Clock;
  readonly softwareVersion: string;
}

export interface Backup {
  readonly fileName: string;
  readonly content: Uint8Array;
}

/**
 * Copy the register out for DF to keep, carrying its own `backup.created` entry. The live register
 * records it only once the browser has the whole file (`recordBackupReceived`), so a transfer that
 * broke off leaves „Letzte Sicherung" where it was.
 *
 * @throws {BackupVerificationFailed} if the copy would not pass a restore's check.
 */
export async function createBackup(deps: CreateBackupDeps): Promise<Backup> {
  const when = deps.clock.now();
  const fileName = backupFileName(when, deps.softwareVersion);
  const { content, inspection } = await deps.backups.snapshot({
    what: "backup.created",
    changedFields: [],
    when,
    why: `file=${fileName}`,
  });
  if (
    inspection === null ||
    !inspection.intact ||
    compareMigrationHistories(inspection.migrations, await deps.backups.softwareMigrations())
      .kind !== "CURRENT"
  ) {
    throw new BackupVerificationFailed();
  }
  return { fileName, content };
}
