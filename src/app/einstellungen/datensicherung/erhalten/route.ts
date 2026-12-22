/**
 * The browser holds the whole backup — only now does the live register record it, so a download
 * that broke off leaves „Letzte Sicherung" where it was. The body is `{ "fileName": "…" }`, the name
 * the download route chose.
 */

import { z } from "zod";
import { recordBackupReceived } from "@/application/backup/record-backup-received";
import { isBackupFileName } from "@/domain/backup/backup";
import { backupDeps } from "../../deps";

const received = z.object({ fileName: z.string().refine(isBackupFileName) });

export async function POST(request: Request): Promise<Response> {
  const parsed = received.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return new Response(null, { status: 400 });
  }
  await recordBackupReceived(backupDeps, parsed.data.fileName);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
