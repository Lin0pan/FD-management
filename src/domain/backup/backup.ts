/**
 * The rules of backing up and restoring the register: which backup this software may restore, and
 * what a backup file is called. Copying the file itself is infrastructure's.
 */

/** One applied migration, as Prisma records it in `_prisma_migrations`. */
export interface MigrationRecord {
  readonly name: string;
  /** SHA-256 of the migration's SQL — a migration edited after the fact keeps its name. */
  readonly checksum: string;
}

/**
 * How a backup's schema stands to this software's.
 *
 * Only `CURRENT` and `BEHIND` may be restored. `AHEAD` and `DIVERGED` would leave a database the
 * software does not understand, and migrations only run forwards.
 */
export type MigrationComparison =
  | { readonly kind: "CURRENT" }
  | { readonly kind: "BEHIND"; readonly missing: ReadonlyArray<string> }
  | { readonly kind: "AHEAD" }
  | { readonly kind: "DIVERGED" }
  | { readonly kind: "FOREIGN" };

function keys(records: ReadonlyArray<MigrationRecord>): string[] {
  return records.map((record) => `${record.name}#${record.checksum}`).sort();
}

/**
 * Compare the migrations a backup carries with the ones this software ships. The version in the file
 * name is never consulted: a file can be renamed, its history cannot.
 */
export function compareMigrationHistories(
  backup: ReadonlyArray<MigrationRecord>,
  software: ReadonlyArray<MigrationRecord>,
): MigrationComparison {
  if (backup.length === 0) {
    return { kind: "FOREIGN" };
  }
  // The names lead with a timestamp, so sorting the keys is migration order.
  const theirs = keys(backup);
  const ours = keys(software);

  const shared = Math.min(theirs.length, ours.length);
  if (theirs.slice(0, shared).join("\n") !== ours.slice(0, shared).join("\n")) {
    return { kind: "DIVERGED" };
  }
  if (theirs.length > ours.length) {
    return { kind: "AHEAD" };
  }
  if (theirs.length < ours.length) {
    const missing = [...software].map((record) => record.name).sort();
    return { kind: "BEHIND", missing: missing.slice(theirs.length) };
  }
  return { kind: "CURRENT" };
}

/** Swedish is the locale that writes `2026-11-03 14:05:09`, so the parts are read off by position. */
const BERLIN = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** `2026-11-03`, `14-05` and `09` for an instant, read in Berlin. */
function berlinStamp(instant: Date): { day: string; minute: string; second: string } {
  const text = BERLIN.format(instant);
  return {
    day: text.slice(0, 10),
    minute: text.slice(11, 16).replace(":", "-"),
    second: text.slice(17, 19),
  };
}

/** The name a backup DF downloads is given, e.g. `fd-backup_2026-11-03_14-05_v0.5.0.db`. */
export function backupFileName(at: Date, softwareVersion: string): string {
  const s = berlinStamp(at);
  return `fd-backup_${s.day}_${s.minute}_v${softwareVersion}.db`;
}

const BACKUP_FILE = /^fd-backup_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}_v[0-9A-Za-z.+-]+\.db$/;

/** Whether a name is one {@link backupFileName} gives — the only kind the log records as received. */
export function isBackupFileName(name: string): boolean {
  return BACKUP_FILE.test(name);
}

/**
 * The name of the copy taken automatically before a restore. To the second, because a restore that
 * is staged twice within a minute must not overwrite the first copy.
 */
export function safetyCopyFileName(at: Date, softwareVersion: string): string {
  const s = berlinStamp(at);
  return `fd-before-restore_${s.day}_${s.minute}-${s.second}_v${softwareVersion}.db`;
}

/**
 * How many safety copies are kept. A technical limit, not DF policy: each copy is the whole register,
 * and the newest is the one way back from a wrong restore.
 */
export const SAFETY_COPIES_KEPT = 3;

const SAFETY_COPY = /^fd-before-restore_(\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2})_v.+\.db$/;

/**
 * The safety copies to delete so that only the `keep` newest remain, read off the instant in each
 * name. Anything else in the folder is left alone, whoever put it there.
 */
export function safetyCopiesToDelete(names: ReadonlyArray<string>, keep: number): string[] {
  const copies = names.flatMap((name) => {
    const stamp = SAFETY_COPY.exec(name)?.[1];
    return stamp === undefined ? [] : [{ name, stamp }];
  });
  copies.sort((a, b) => b.stamp.localeCompare(a.stamp));
  return copies.slice(keep).map((copy) => copy.name);
}

/**
 * Why a staged restore could not be swapped in at start-up, by the step that failed. A code rather
 * than a sentence: it is written beside the register, and the screen words it (`de.ts`).
 */
export const RESTORE_FAILURE_CODES = ["SAFETY_COPY_FAILED", "SWAP_FAILED", "UNKNOWN"] as const;

export type RestoreFailureCode = (typeof RESTORE_FAILURE_CODES)[number];
