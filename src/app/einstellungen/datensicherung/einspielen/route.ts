/**
 * Step 2 of a restore: stage the backup `pruefen/` checked, named by its token, and restart. The
 * answer has to reach the browser before the restart, so it is JSON rather than a redirect.
 */

import { z } from "zod";
import { stageRestore } from "@/application/backup/stage-restore";
import type { StageActionState } from "../../backup-state";
import { backupDeps } from "../../deps";
import { answer, restoreRefusal } from "../refusal";

const body = z.object({ token: z.string().min(1) });

export async function POST(request: Request): Promise<Response> {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return new Response(null, { status: 400 });
  }
  try {
    const staged = await stageRestore(backupDeps, parsed.data.token);
    const state: StageActionState = {
      status: "staged",
      restartingFrom: staged.restartingFrom,
      supervised: staged.supervised,
    };
    return answer(state);
  } catch (error: unknown) {
    return answer(restoreRefusal(error));
  }
}
