/** „Abbrechen" after a check: the checked backup is dropped and nothing else changes. */

import { discardCheckedBackup } from "@/application/backup/discard-checked-backup";
import { backupDeps } from "../../deps";

export async function POST(): Promise<Response> {
  await discardCheckedBackup(backupDeps);
  return new Response(null, { status: 204 });
}
