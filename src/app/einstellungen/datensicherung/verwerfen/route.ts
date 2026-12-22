/** „Wartende Sicherung verwerfen": the staged restore goes, and the next start swaps nothing in. */

import { discardStagedRestore } from "@/application/backup/discard-staged-restore";
import { backupDeps } from "../../deps";

export async function POST(): Promise<Response> {
  await discardStagedRestore(backupDeps);
  return new Response(null, { status: 204 });
}
