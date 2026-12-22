"use server";

/**
 * The write actions of the afternoon itself (`tasks/prd-us-34-distribution-session.md` §US-34.7):
 * start it, end it, throw an empty one away, open the last one up again. Each reads the form, calls
 * one use case and turns a typed domain error into a German sentence — every rule about *whether*
 * the act is allowed lives in the use cases and, for „one at a time", in the database's own index
 * (US-34.3).
 */

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { discardDistributionSession } from "@/application/distribution/discard-distribution-session";
import { endDistributionSession } from "@/application/distribution/end-distribution-session";
import { reopenDistributionSession } from "@/application/distribution/reopen-distribution-session";
import { startDistributionSession } from "@/application/distribution/start-distribution-session";
import {
  DistributionSessionAlreadyRunning,
  DistributionSessionNotEmpty,
  DistributionSessionNotReopenable,
  MissingAuditReason,
  MissingRequiredField,
  NoDistributionSessionRunning,
  SessionWhileRestoreWaits,
} from "@/domain/errors";
import { de } from "@/i18n/de";
import { tierOf } from "../notice-tier";
import { counterActionDeps } from "./deps";
import { GROUP_OPTIONS, GROUP_OPTIONS_IN_ORDER } from "./session-options";
import type { SessionActionState } from "./session-state";

/** What the radio group sends: one of the three options, never a list of groups (US-34.7). */
const groupsField = z.enum(GROUP_OPTIONS_IN_ORDER);

/** „Kostenlose Ausgabe": a native checkbox posts `on` when ticked and nothing when not (US-47.5). */
const freeField = z
  .literal("on")
  .optional()
  .transform((value): boolean => value === "on");

/** The session a hidden field names — a positive whole number, or the screen is stale. */
const sessionIdField = z
  .string()
  .regex(/^\d+$/)
  .transform((value): number => Number(value));

/** Start the afternoon with the chosen groups, free or not. */
export async function startSessionAction(
  _previous: SessionActionState,
  formData: FormData,
): Promise<SessionActionState> {
  const chosen = groupsField.safeParse(String(formData.get("groups") ?? ""));
  if (!chosen.success) {
    return {
      status: "error",
      message: de.distribution.session.start.errors.noGroup,
      tier: tierOf(new MissingRequiredField("groups")),
    };
  }

  const free = freeField.safeParse(formData.get("free") ?? undefined);
  if (!free.success) {
    // Anything but `on` or nothing is a tampered form, not a choice to explain.
    return {
      status: "error",
      message: de.distribution.session.start.errors.unknown,
      tier: "error",
    };
  }

  try {
    await startDistributionSession(counterActionDeps, {
      groups: GROUP_OPTIONS[chosen.data],
      free: free.data,
    });
  } catch (error: unknown) {
    return { status: "error", message: startMessage(error), tier: tierOf(error) };
  }
  revalidatePath("/ausgabe");
  return { status: "idle" };
}

/** Why the afternoon could not be started: one runs already, or a restore would replace it. */
function startMessage(error: unknown): string {
  if (error instanceof DistributionSessionAlreadyRunning) {
    return de.distribution.session.start.errors.alreadyRunning;
  }
  if (error instanceof SessionWhileRestoreWaits) {
    return de.distribution.session.start.errors.restoreWaiting;
  }
  return de.distribution.session.start.errors.unknown;
}

/**
 * End the afternoon. The summary the use case returns is not carried back: ending replaces this
 * screen with the one that states what the session came to, so a sentence here would be the same
 * figures twice.
 */
export async function endSessionAction(): Promise<SessionActionState> {
  try {
    await endDistributionSession(counterActionDeps);
  } catch (error: unknown) {
    return {
      status: "error",
      message:
        error instanceof NoDistributionSessionRunning
          ? de.distribution.session.end.errors.notRunning
          : de.distribution.session.end.errors.unknown,
      tier: tierOf(error),
    };
  }
  revalidatePath("/ausgabe");
  return { status: "idle" };
}

/** Throw an empty afternoon away. Nothing is written down about it (FR-7). */
export async function discardSessionAction(): Promise<SessionActionState> {
  try {
    await discardDistributionSession(counterActionDeps);
  } catch (error: unknown) {
    return { status: "error", message: discardMessage(error), tier: tierOf(error) };
  }
  revalidatePath("/ausgabe");
  return { status: "idle" };
}

/** Why the afternoon could not be thrown away — it has been served at, or it is no longer running. */
function discardMessage(error: unknown): string {
  if (error instanceof DistributionSessionNotEmpty) {
    return de.distribution.session.discard.errors.notEmpty;
  }
  if (error instanceof NoDistributionSessionRunning) {
    return de.distribution.session.discard.errors.notRunning;
  }
  return de.distribution.session.discard.errors.unknown;
}

/**
 * Open the afternoon that ended last, with the reason typed into the control (US-34.8).
 *
 * The session is named by the form rather than looked up here: between the render and the press,
 * another workstation may have ended a newer one, and that session is not the one this screen was
 * offering. The use case refuses it (`DistributionSessionNotReopenable`) rather than reopening
 * whatever is newest.
 */
export async function reopenSessionAction(
  _previous: SessionActionState,
  formData: FormData,
): Promise<SessionActionState> {
  const sessionId = sessionIdField.safeParse(String(formData.get("sessionId") ?? ""));
  if (!sessionId.success) {
    return {
      status: "error",
      message: de.distribution.session.reopen.errors.unknown,
      tier: "error",
    };
  }

  try {
    await reopenDistributionSession(counterActionDeps, {
      sessionId: sessionId.data,
      reason: String(formData.get("reason") ?? ""),
    });
  } catch (error: unknown) {
    return { status: "error", message: reopenMessage(error), tier: tierOf(error) };
  }
  revalidatePath("/ausgabe");
  return { status: "idle" };
}

/** Why the afternoon could not be opened again: no reason, not the last one, or a restore waits. */
function reopenMessage(error: unknown): string {
  if (error instanceof MissingAuditReason) {
    return de.distribution.session.reopen.errors.missingReason;
  }
  if (error instanceof DistributionSessionNotReopenable) {
    return de.distribution.session.reopen.errors.notReopenable;
  }
  if (error instanceof SessionWhileRestoreWaits) {
    return de.distribution.session.reopen.errors.restoreWaiting;
  }
  return de.distribution.session.reopen.errors.unknown;
}
