/**
 * „Sicherung einspielen" — the uploaded file is the raw request body, read here rather than through
 * a server action so that the one upload this large does not raise every action's body limit.
 * Checks the file and stages it in one go until the screen asks between the two steps (US-48.5).
 * Staging restarts the software; the answer has to reach the browser first, so it is JSON.
 */

import { checkBackup } from "@/application/backup/check-backup";
import { stageRestore } from "@/application/backup/stage-restore";
import {
  BackupCandidateChanged,
  BackupDamaged,
  BackupFromNewerVersion,
  BackupIncompatible,
  BackupMigrationFailed,
  BackupNeedsMigrationTool,
  BackupNotADatabase,
} from "@/domain/errors";
import { de } from "@/i18n/de";
import { tierOf } from "../../../notice-tier";
import type { RestoreActionState } from "../../backup-state";
import { backupDeps } from "../../deps";

/** Far above any register of ~240 households, low enough that a wrong file is refused unread. */
const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;

/** The body, or `null` once it runs past `limit` — counted as it arrives, not trusted from a header. */
async function readUpTo(request: Request, limit: number): Promise<Uint8Array | null> {
  if (Number(request.headers.get("Content-Length") ?? 0) > limit) {
    return null;
  }
  if (request.body === null) {
    return new Uint8Array();
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      return Buffer.concat(chunks);
    }
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
}

/** Turn a typed refusal from `checkBackup` or `stageRestore` into the section's words. */
function restoreRefusal(error: unknown): string {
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
  return words.unknown;
}

function answer(state: RestoreActionState): Response {
  return Response.json(state, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request): Promise<Response> {
  const words = de.settings.backup.errors;
  const content = await readUpTo(request, MAX_UPLOAD_BYTES);
  if (content === null) {
    return answer({ status: "error", message: words.tooLarge, tier: "refusal" });
  }
  if (content.byteLength === 0) {
    return answer({ status: "error", message: words.noFile, tier: "refusal" });
  }
  try {
    const { token } = await checkBackup(backupDeps, content);
    const staged = await stageRestore(backupDeps, token);
    return answer({
      status: "staged",
      restartingFrom: staged.restartingFrom,
      supervised: staged.supervised,
    });
  } catch (error: unknown) {
    return answer({ status: "error", message: restoreRefusal(error), tier: tierOf(error) });
  }
}
