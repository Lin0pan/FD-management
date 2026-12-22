/**
 * What the upload route answers the restore form with. Outside the route because a `route.ts` may
 * export nothing but its handlers.
 */

import type { NoticeTier } from "../notice-tier";

export type RestoreActionState =
  | { readonly status: "idle" }
  | { readonly status: "error"; readonly message: string; readonly tier: NoticeTier }
  | {
      readonly status: "staged";
      /** The start that is ending; the screen waits for a different one. */
      readonly restartingFrom: string;
      readonly supervised: boolean;
    };

export const initialRestoreActionState: RestoreActionState = { status: "idle" };
