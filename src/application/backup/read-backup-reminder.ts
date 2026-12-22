import { backupReminder, type BackupReminder } from "@/domain/backup/reminder";
import type { Clock, DatabaseBackups, DistributionSessionRepository } from "../ports";

export interface ReadBackupReminderDeps {
  readonly backups: DatabaseBackups;
  readonly sessions: DistributionSessionRepository;
  readonly clock: Clock;
}

/** Whether a backup is due now, from the live register's last `backup.created`. Writes nothing. */
export async function readBackupReminder(deps: ReadBackupReminderDeps): Promise<BackupReminder> {
  const [lastBackupAt, ended] = await Promise.all([
    deps.backups.lastCreatedAt(),
    deps.sessions.listEnded(),
  ]);
  return backupReminder(lastBackupAt, ended, deps.clock.now());
}
