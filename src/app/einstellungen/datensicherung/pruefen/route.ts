/**
 * „Prüfen", step 1 of a restore — the uploaded file is the raw request body, read here rather than
 * through a server action so that the one upload this large does not raise every action's body
 * limit. Writes nothing; `einspielen/` is step 2.
 */

import { checkBackup } from "@/application/backup/check-backup";
import { de } from "@/i18n/de";
import { germanDateTime, germanDayOf } from "@/i18n/format";
import type { CheckActionState } from "../../backup-state";
import { backupDeps } from "../../deps";
import { answer, restoreRefusal } from "../refusal";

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
    const check = await checkBackup(backupDeps, content);
    // Instants, so their days are read in Berlin (`germanDayOf`).
    const lastSession =
      check.lastSessionStartedAt === null ? null : germanDayOf(check.lastSessionStartedAt);
    const checked: CheckActionState = {
      status: "checked",
      token: check.token,
      summary: de.settings.backup.summary(
        check.takenAt === null ? null : germanDateTime(check.takenAt),
        check.households,
        lastSession,
      ),
      takenOn: check.takenAt === null ? null : germanDayOf(check.takenAt),
      migrationsApplied: check.migrationsApplied,
      sessionRunning: check.sessionRunning,
    };
    return answer(checked);
  } catch (error: unknown) {
    return answer(restoreRefusal(error));
  }
}
