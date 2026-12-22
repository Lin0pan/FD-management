/**
 * What the Datensicherung routes answer the restore section with. Outside the routes because a
 * `route.ts` may export nothing but its handlers.
 */

import type { RestoreFailureCode } from "@/domain/backup/backup";
import type { NoticeTier } from "../notice-tier";

export interface Refused {
  readonly status: "error";
  readonly message: string;
  readonly tier: NoticeTier;
}

/** A checked backup in the words the section shows it in. */
export interface CheckedBackup {
  readonly token: string;
  readonly summary: string;
  /** The day it was taken, for the restore button's label; `null` when the file does not say. */
  readonly takenOn: string | null;
  readonly migrationsApplied: number;
  readonly sessionRunning: boolean;
}

/** Step 1, „Prüfen". */
export type CheckActionState =
  { readonly status: "idle" } | Refused | ({ readonly status: "checked" } & CheckedBackup);

/** Step 2, the restore button. */
export type StageActionState =
  | Refused
  | {
      readonly status: "staged";
      /** The start that is ending; the screen waits for a different one. */
      readonly restartingFrom: string;
      readonly supervised: boolean;
    };

export const initialCheckActionState: CheckActionState = { status: "idle" };

/** A restore staged and not swapped in; `failure` is why the last start could not, if it tried. */
export interface WaitingRestore {
  readonly failure: RestoreFailureCode | null;
}
