/** The restore routes' shared answer to a typed refusal from `checkBackup` or `stageRestore`. */

import {
  BackupCandidateChanged,
  BackupDamaged,
  BackupFromNewerVersion,
  BackupIncompatible,
  BackupMigrationFailed,
  BackupNeedsMigrationTool,
  BackupNotADatabase,
  RestoreDuringRunningSession,
} from "@/domain/errors";
import { de } from "@/i18n/de";
import { tierOf } from "../../notice-tier";
import type { Refused } from "../backup-state";

function sentence(error: unknown): string {
  const words = de.settings.backup.errors;
  if (error instanceof BackupNotADatabase) {
    return words.notADatabase;
  }
  if (error instanceof BackupDamaged) {
    return words.damaged;
  }
  if (error instanceof BackupFromNewerVersion) {
    return words.newerVersion;
  }
  if (error instanceof BackupIncompatible) {
    return words.incompatible;
  }
  if (error instanceof BackupNeedsMigrationTool) {
    return words.needsMigrationTool;
  }
  if (error instanceof BackupMigrationFailed) {
    return words.migrationFailed;
  }
  if (error instanceof BackupCandidateChanged) {
    return words.candidateChanged;
  }
  if (error instanceof RestoreDuringRunningSession) {
    return words.sessionRunning;
  }
  return words.unknown;
}

export function restoreRefusal(error: unknown): Refused {
  return { status: "error", message: sentence(error), tier: tierOf(error) };
}

/** Every answer is about the register as it stands, so none may be cached. */
export function answer(state: object): Response {
  return Response.json(state, { headers: { "Cache-Control": "no-store" } });
}
