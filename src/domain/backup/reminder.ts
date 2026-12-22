/**
 * Whether a backup is due — the one rule the start page and the end of a session both read, so the
 * two cannot disagree (US-48.7).
 */

import { berlinDayKey } from "../distribution/attendance";

/** What the reminder says. `NEVER` stands even before the first session has ended (US-48.7). */
export type BackupReminder =
  | { readonly kind: "NEVER" }
  | { readonly kind: "DUE"; readonly sessionsEnded: number; readonly daysSince: number }
  | { readonly kind: "UP_TO_DATE" };

const DAY_MS = 86_400_000;

/** Whole calendar days between two instants as read in Berlin — midnight to midnight, not 24 hours. */
function berlinDaysBetween(from: Date, to: Date): number {
  return (Date.parse(berlinDayKey(to)) - Date.parse(berlinDayKey(from))) / DAY_MS;
}

/**
 * The reminder as of `now`. A session counts once it has **ended** after the last backup: a running
 * one still changes, and a free one is an afternoon's records like any other.
 */
export function backupReminder(
  lastBackupAt: Date | null,
  sessions: ReadonlyArray<{ readonly endedAt: Date | null }>,
  now: Date,
): BackupReminder {
  if (lastBackupAt === null) {
    return { kind: "NEVER" };
  }
  const sessionsEnded = sessions.filter(
    (session) => session.endedAt !== null && session.endedAt > lastBackupAt,
  ).length;
  if (sessionsEnded === 0) {
    return { kind: "UP_TO_DATE" };
  }
  return { kind: "DUE", sessionsEnded, daysSince: berlinDaysBetween(lastBackupAt, now) };
}
