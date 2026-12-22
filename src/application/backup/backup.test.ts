import { beforeEach, describe, expect, it } from "vitest";
import type { MigrationRecord } from "@/domain/backup/backup";
import {
  BackupCandidateChanged,
  BackupDamaged,
  BackupFromNewerVersion,
  BackupIncompatible,
  BackupMigrationFailed,
  BackupNeedsMigrationTool,
  BackupNotADatabase,
  BackupVerificationFailed,
  RestoreDuringRunningSession,
} from "@/domain/errors";
import type { DistributionSession } from "@/domain/distribution/session";
import type {
  AuditEntry,
  AuditLog,
  BackupInspection,
  BackupSnapshot,
  CandidateSummary,
  Clock,
  DatabaseBackups,
  DistributionSessionRepository,
  ProcessControl,
  RestoreFailure,
} from "../ports";
import { applyStagedRestore } from "./apply-staged-restore";
import { checkBackup } from "./check-backup";
import { createBackup } from "./create-backup";
import { discardCheckedBackup } from "./discard-checked-backup";
import { discardStagedRestore } from "./discard-staged-restore";
import { readBackupReminder } from "./read-backup-reminder";
import { readLastBackup } from "./read-last-backup";
import { recordBackupReceived } from "./record-backup-received";
import { readRestoreStatus } from "./read-restore-status";
import { stageRestore } from "./stage-restore";

/** Hand-written fakes only. */

const NOW = new Date("2026-11-03T13:05:09.000Z");
const VERSION = "0.5.0";
const INIT: MigrationRecord = { name: "20261011190927_init", checksum: "a1" };
const SECOND: MigrationRecord = { name: "20261102080000_add_backup", checksum: "b2" };
const REGISTER = new Uint8Array([1, 2, 3]);
const OFFERED = new Uint8Array([4, 5, 6]);

/** The register, the candidate and the staged restore as three slots, the way the adapter has them. */
class FakeDatabaseBackups implements DatabaseBackups {
  register: Uint8Array = REGISTER;
  candidate: Uint8Array | null = null;
  staged: Uint8Array | null = null;
  readonly safetyCopies = new Map<string, Uint8Array>();
  inspection: BackupInspection | null = { intact: true, migrations: [INIT, SECOND] };
  snapshotInspection: BackupInspection | null = { intact: true, migrations: [INIT, SECOND] };
  /** The entries written into a snapshot rather than into the register. */
  readonly snapshotEntries: AuditEntry[] = [];
  software: ReadonlyArray<MigrationRecord> = [INIT, SECOND];
  migrationFails = false;
  migrationTool = true;
  migrated = false;
  last: Date | null = null;
  summary: CandidateSummary = {
    takenAt: new Date("2026-10-12T12:05:00.000Z"),
    households: 238,
    lastSessionStartedAt: new Date("2026-10-10T12:00:00.000Z"),
  };

  snapshot(entry: AuditEntry): Promise<BackupSnapshot> {
    this.snapshotEntries.push(entry);
    return Promise.resolve({ content: this.register, inspection: this.snapshotInspection });
  }
  lastCreatedAt(): Promise<Date | null> {
    return Promise.resolve(this.last);
  }
  softwareMigrations(): Promise<ReadonlyArray<MigrationRecord>> {
    return Promise.resolve(this.software);
  }
  receiveCandidate(content: Uint8Array): Promise<void> {
    this.candidate = content;
    return Promise.resolve();
  }
  inspectCandidate(): Promise<BackupInspection | null> {
    return Promise.resolve(this.inspection);
  }
  /** Set to stand for a second tab's „Abbrechen" landing while this check runs. */
  discardedMeanwhile = false;
  summariseCandidate(): Promise<CandidateSummary> {
    if (this.discardedMeanwhile) {
      this.candidate = null;
    }
    return Promise.resolve(this.summary);
  }
  candidateToken(): Promise<string | null> {
    return Promise.resolve(this.candidate === null ? null : `sha-${this.candidate.join(".")}`);
  }
  canMigrate(): Promise<boolean> {
    return Promise.resolve(this.migrationTool);
  }
  migrateCandidate(): Promise<void> {
    if (this.migrationFails) {
      return Promise.reject(new BackupMigrationFailed());
    }
    this.migrated = true;
    return Promise.resolve();
  }
  discardCandidate(): Promise<void> {
    this.candidate = null;
    return Promise.resolve();
  }
  stageCandidate(): Promise<void> {
    this.staged = this.candidate;
    this.candidate = null;
    return Promise.resolve();
  }
  hasStagedRestore(): Promise<boolean> {
    return Promise.resolve(this.staged !== null);
  }
  discardStaged(): Promise<void> {
    this.staged = null;
    return Promise.resolve();
  }
  failure: RestoreFailure | null = null;
  recordRestoreFailure(failure: RestoreFailure): Promise<void> {
    this.failure = failure;
    return Promise.resolve();
  }
  restoreFailure(): Promise<RestoreFailure | null> {
    return Promise.resolve(this.failure);
  }
  clearingFails = false;
  clearRestoreFailure(): Promise<void> {
    if (this.clearingFails) {
      return Promise.reject(new Error("note not removable"));
    }
    this.failure = null;
    return Promise.resolve();
  }
  /** A full disk, say: the copy of the current register cannot be written. */
  safetyCopyFails = false;
  preserveCurrent(fileName: string): Promise<void> {
    if (this.safetyCopyFails) {
      return Promise.reject(new Error("ENOSPC"));
    }
    this.safetyCopies.set(fileName, this.register);
    return Promise.resolve();
  }
  swapFails = false;
  swapInStaged(): Promise<void> {
    if (this.swapFails) {
      return Promise.reject(new Error("EBUSY"));
    }
    if (this.staged !== null) {
      this.register = this.staged;
      this.staged = null;
    }
    return Promise.resolve();
  }
}

class FakeAuditLog implements AuditLog {
  readonly entries: AuditEntry[] = [];
  appendFails = false;
  append(entry: AuditEntry): Promise<void> {
    if (this.appendFails) {
      return Promise.reject(new Error("SQLITE_READONLY"));
    }
    this.entries.push(entry);
    return Promise.resolve();
  }
}

class FakeProcess implements ProcessControl {
  readonly bootId = "boot-1";
  readonly supervised = true;
  restarted = false;
  restartSoon(): void {
    this.restarted = true;
  }
}

/** Only whether a session runs matters here; every other read fails loudly. */
class FakeSessions implements DistributionSessionRepository {
  running: DistributionSession | null = null;
  ended: DistributionSession[] = [];
  findRunning(): Promise<DistributionSession | null> {
    return Promise.resolve(this.running);
  }
  lastEnded(): Promise<DistributionSession | null> {
    return Promise.reject(new Error("lastEnded has a suite of its own"));
  }
  listEnded(): Promise<ReadonlyArray<DistributionSession>> {
    return Promise.resolve(this.ended);
  }
  findById(): Promise<DistributionSession | null> {
    return Promise.reject(new Error("findById has a suite of its own"));
  }
  start(): Promise<DistributionSession> {
    return Promise.reject(new Error("start has a suite of its own"));
  }
  end(): Promise<void> {
    return Promise.reject(new Error("end has a suite of its own"));
  }
  discard(): Promise<void> {
    return Promise.reject(new Error("discard has a suite of its own"));
  }
  reopen(): Promise<void> {
    return Promise.reject(new Error("reopen has a suite of its own"));
  }
}

const RUNNING: DistributionSession = {
  id: 7,
  startedAt: new Date("2026-11-03T12:30:00.000Z"),
  endedAt: null,
  groups: ["BLUE"],
  free: false,
};

const clock: Clock = { now: () => NOW };

let backups: FakeDatabaseBackups;
let audit: FakeAuditLog;
let process: FakeProcess;
let sessions: FakeSessions;

beforeEach(() => {
  backups = new FakeDatabaseBackups();
  audit = new FakeAuditLog();
  process = new FakeProcess();
  sessions = new FakeSessions();
});

function deps() {
  return { backups, audit, clock, process, sessions, softwareVersion: VERSION };
}

describe("createBackup", () => {
  const FILE = "fd-backup_2026-11-03_14-05_v0.5.0.db";

  it("hands out the register under a name carrying the date and the version", async () => {
    const backup = await createBackup(deps());

    expect(backup.content).toBe(REGISTER);
    expect(backup.fileName).toBe(FILE);
  });

  it("a restored register knows when its backup was taken", async () => {
    await createBackup(deps());

    expect(backups.snapshotEntries).toEqual([
      { what: "backup.created", changedFields: [], when: NOW, why: `file=${FILE}` },
    ]);
  });

  it("does not record the backup in the register before the browser has it", async () => {
    await createBackup(deps());

    expect(audit.entries).toEqual([]);
  });

  it.each([
    ["is not SQLite", null],
    ["is damaged", { intact: false, migrations: [INIT, SECOND] }],
    ["is not on this version's migrations", { intact: true, migrations: [INIT] }],
  ])("refuses to hand out a backup that fails its own check: it %s", async (_label, inspection) => {
    backups.snapshotInspection = inspection;

    await expect(createBackup(deps())).rejects.toThrow(BackupVerificationFailed);

    expect(audit.entries).toEqual([]);
  });
});

describe("recordBackupReceived", () => {
  it("records a backup only once it has been received", async () => {
    await recordBackupReceived(deps(), "fd-backup_2026-11-03_14-05_v0.5.0.db");

    expect(audit.entries).toEqual([
      {
        what: "backup.created",
        changedFields: [],
        when: NOW,
        why: "file=fd-backup_2026-11-03_14-05_v0.5.0.db",
      },
    ]);
  });
});

describe("readLastBackup", () => {
  it("is null while no backup was ever taken", async () => {
    expect(await readLastBackup(deps())).toBeNull();
  });

  it("is the instant the last backup was taken", async () => {
    backups.last = NOW;

    expect(await readLastBackup(deps())).toBe(NOW);
  });
});

describe("readBackupReminder", () => {
  const endedAt = (iso: string): DistributionSession => ({
    ...RUNNING,
    endedAt: new Date(iso),
  });

  it("is due for ever when no backup was ever made", async () => {
    expect(await readBackupReminder(deps())).toEqual({ kind: "NEVER" });
  });

  it("is due once a session has ended after the last backup", async () => {
    backups.last = new Date("2026-10-25T09:00:00.000Z");
    sessions.ended = [endedAt("2026-10-29T16:00:00.000Z"), endedAt("2026-10-22T16:00:00.000Z")];

    expect(await readBackupReminder(deps())).toEqual({
      kind: "DUE",
      sessionsEnded: 1,
      daysSince: 9,
    });
  });

  it("is up to date when the backup was taken after the last session ended", async () => {
    backups.last = NOW;
    sessions.ended = [endedAt("2026-10-29T16:00:00.000Z")];

    expect(await readBackupReminder(deps())).toEqual({ kind: "UP_TO_DATE" });
  });

  it("writes nothing", async () => {
    await readBackupReminder(deps());

    expect(audit.entries).toEqual([]);
  });
});

describe("checkBackup", () => {
  it("shows the date the backup was taken", async () => {
    const check = await checkBackup(deps(), OFFERED);

    expect(check).toEqual({
      takenAt: new Date("2026-10-12T12:05:00.000Z"),
      households: 238,
      lastSessionStartedAt: new Date("2026-10-10T12:00:00.000Z"),
      migrationsApplied: 0,
      token: "sha-4.5.6",
      sessionRunning: false,
    });
  });

  it("checks a backup while a session runs, and says the restore must wait", async () => {
    sessions.running = RUNNING;

    const check = await checkBackup(deps(), OFFERED);

    expect(check.sessionRunning).toBe(true);
    expect(backups.candidate).toBe(OFFERED);
  });

  it("says the date is unknown for a backup that does not carry one", async () => {
    backups.summary = { takenAt: null, households: 0, lastSessionStartedAt: null };

    const check = await checkBackup(deps(), OFFERED);

    expect(check.takenAt).toBeNull();
    expect(check.lastSessionStartedAt).toBeNull();
  });

  it("brings a backup from an older version up to this one on the candidate", async () => {
    backups.inspection = { intact: true, migrations: [INIT] };

    const check = await checkBackup(deps(), OFFERED);

    expect(backups.migrated).toBe(true);
    expect(check.migrationsApplied).toBe(1);
    expect(backups.register).toBe(REGISTER);
  });

  it("writes nothing to the log on checking and leaves the candidate for the restore", async () => {
    backups.staged = REGISTER;

    await checkBackup(deps(), OFFERED);

    expect(audit.entries).toEqual([]);
    expect(backups.candidate).toBe(OFFERED);
    expect(backups.staged).toBe(REGISTER);
    expect(backups.register).toBe(REGISTER);
    expect(process.restarted).toBe(false);
  });

  it.each([
    ["a file that is not SQLite", null, BackupNotADatabase],
    [
      "an SQLite file with no migration history",
      { intact: true, migrations: [] },
      BackupNotADatabase,
    ],
    ["a damaged file", { intact: false, migrations: [INIT, SECOND] }, BackupDamaged],
    [
      "a backup from a newer version",
      {
        intact: true,
        migrations: [INIT, SECOND, { name: "20261203080000_more", checksum: "c3" }],
      },
      BackupFromNewerVersion,
    ],
    [
      "a backup whose history parted from ours",
      { intact: true, migrations: [{ name: INIT.name, checksum: "edited" }] },
      BackupIncompatible,
    ],
  ])("refuses %s and discards it", async (_label, inspection, error) => {
    backups.inspection = inspection;

    await expect(checkBackup(deps(), OFFERED)).rejects.toThrow(error);

    expect(backups.candidate).toBeNull();
    expect(backups.staged).toBeNull();
    expect(backups.register).toBe(REGISTER);
    expect(audit.entries).toEqual([]);
  });

  it("discards the candidate when bringing an older backup up fails", async () => {
    backups.inspection = { intact: true, migrations: [INIT] };
    backups.migrationFails = true;

    await expect(checkBackup(deps(), OFFERED)).rejects.toThrow(BackupMigrationFailed);

    expect(backups.candidate).toBeNull();
  });

  it("refuses an older backup where nothing can bring it up", async () => {
    backups.inspection = { intact: true, migrations: [INIT] };
    backups.migrationTool = false;

    await expect(checkBackup(deps(), OFFERED)).rejects.toThrow(BackupNeedsMigrationTool);

    expect(backups.migrated).toBe(false);
    expect(backups.candidate).toBeNull();
  });

  it("still accepts a backup of the same version where nothing could migrate one", async () => {
    backups.migrationTool = false;

    expect((await checkBackup(deps(), OFFERED)).migrationsApplied).toBe(0);
  });

  it("refuses a check whose backup another tab discarded meanwhile", async () => {
    backups.discardedMeanwhile = true;

    await expect(checkBackup(deps(), OFFERED)).rejects.toThrow(BackupCandidateChanged);
  });
});

describe("discardCheckedBackup", () => {
  it("drops the checked backup and writes nothing to the log", async () => {
    await checkBackup(deps(), OFFERED);

    await discardCheckedBackup(deps());

    expect(backups.candidate).toBeNull();
    expect(audit.entries).toEqual([]);
  });
});

describe("stageRestore", () => {
  it("stages the checked backup and restarts the software", async () => {
    const { token } = await checkBackup(deps(), OFFERED);

    const result = await stageRestore(deps(), token);

    expect(backups.staged).toBe(OFFERED);
    expect(backups.register).toBe(REGISTER);
    expect(result).toEqual({ restartingFrom: "boot-1", supervised: true });
    expect(process.restarted).toBe(true);
  });

  it("records the staging in the register that is about to be replaced", async () => {
    const { token } = await checkBackup(deps(), OFFERED);

    await stageRestore(deps(), token);

    expect(audit.entries).toEqual([
      { what: "backup.restoreStaged", changedFields: [], when: NOW, why: "token=sha-4.5.6" },
    ]);
  });

  it("refuses to restore a file other than the one checked", async () => {
    const { token } = await checkBackup(deps(), OFFERED);
    await checkBackup(deps(), new Uint8Array([7, 8, 9]));

    await expect(stageRestore(deps(), token)).rejects.toThrow(BackupCandidateChanged);

    expect(backups.staged).toBeNull();
    expect(audit.entries).toEqual([]);
    expect(process.restarted).toBe(false);
  });

  it("refuses to restore while a distribution session runs", async () => {
    const { token } = await checkBackup(deps(), OFFERED);
    sessions.running = RUNNING;

    await expect(stageRestore(deps(), token)).rejects.toThrow(RestoreDuringRunningSession);

    expect(backups.staged).toBeNull();
    expect(backups.candidate).toBe(OFFERED);
    expect(audit.entries).toEqual([]);
    expect(process.restarted).toBe(false);
  });

  it("refuses a running session before it asks about the file", async () => {
    sessions.running = RUNNING;

    await expect(stageRestore(deps(), "no-such-token")).rejects.toThrow(
      RestoreDuringRunningSession,
    );
  });

  it("refuses to restore once the checked backup has been discarded", async () => {
    const { token } = await checkBackup(deps(), OFFERED);
    await discardCheckedBackup(deps());

    await expect(stageRestore(deps(), token)).rejects.toThrow(BackupCandidateChanged);

    expect(backups.staged).toBeNull();
    expect(process.restarted).toBe(false);
  });
});

describe("applyStagedRestore", () => {
  it("does nothing on a start with no restore staged", async () => {
    expect(await applyStagedRestore(deps())).toBeNull();

    expect(backups.register).toBe(REGISTER);
    expect(backups.safetyCopies.size).toBe(0);
    expect(audit.entries).toEqual([]);
  });

  it("keeps a copy of the register it replaces before swapping the backup in", async () => {
    backups.staged = OFFERED;

    const result = await applyStagedRestore(deps());

    const name = "fd-before-restore_2026-11-03_14-05-09_v0.5.0.db";
    expect(result).toEqual({ status: "restored", safetyCopy: name, unrecorded: null });
    expect(backups.safetyCopies.get(name)).toBe(REGISTER);
    expect(backups.register).toBe(OFFERED);
  });

  it("records the restore in the register that was swapped in", async () => {
    backups.staged = OFFERED;

    await applyStagedRestore(deps());

    expect(audit.entries).toEqual([
      {
        what: "backup.restored",
        changedFields: [],
        when: NOW,
        why: "safetyCopy=fd-before-restore_2026-11-03_14-05-09_v0.5.0.db",
      },
    ]);
  });

  it("records why the swap failed and keeps the backup waiting", async () => {
    backups.staged = OFFERED;
    backups.swapFails = true;

    const result = await applyStagedRestore(deps());

    expect(result).toMatchObject({ status: "failed", code: "SWAP_FAILED" });
    expect(backups.failure).toEqual({ code: "SWAP_FAILED", at: NOW });
    expect(backups.staged).toBe(OFFERED);
    expect(backups.register).toBe(REGISTER);
    expect(audit.entries).toEqual([]);
  });

  it("says the safety copy failed when the register could not be copied aside", async () => {
    backups.staged = OFFERED;
    backups.safetyCopyFails = true;

    const result = await applyStagedRestore(deps());

    expect(result).toMatchObject({ status: "failed", code: "SAFETY_COPY_FAILED" });
    expect(backups.failure).toEqual({ code: "SAFETY_COPY_FAILED", at: NOW });
    expect(backups.staged).toBe(OFFERED);
    expect(backups.register).toBe(REGISTER);
  });

  it("calls a failure before the safety copy unknown", async () => {
    backups.staged = OFFERED;
    backups.failure = { code: "SWAP_FAILED", at: new Date("2026-11-01T08:00:00.000Z") };
    backups.clearingFails = true;

    const result = await applyStagedRestore(deps());

    expect(result).toMatchObject({ status: "failed", code: "UNKNOWN" });
    expect(backups.failure).toEqual({ code: "UNKNOWN", at: NOW });
    expect(backups.safetyCopies.size).toBe(0);
  });

  it("does not call a restore failed when only its log entry could not be written", async () => {
    backups.staged = OFFERED;
    audit.appendFails = true;

    const result = await applyStagedRestore(deps());

    expect(result).toMatchObject({
      status: "restored",
      safetyCopy: "fd-before-restore_2026-11-03_14-05-09_v0.5.0.db",
    });
    expect(result?.status === "restored" ? result.unrecorded : null).toBeInstanceOf(Error);
    expect(backups.register).toBe(OFFERED);
    expect(backups.failure).toBeNull();
  });

  it("clears an earlier failure once a later attempt succeeds", async () => {
    backups.staged = OFFERED;
    backups.failure = { code: "SWAP_FAILED", at: new Date("2026-11-01T08:00:00.000Z") };

    await applyStagedRestore(deps());

    expect(backups.failure).toBeNull();
    expect(backups.register).toBe(OFFERED);
  });
});

describe("readRestoreStatus", () => {
  it("names this start, so the browser sees when the restart has happened", async () => {
    expect(await readRestoreStatus(deps())).toEqual({
      bootId: "boot-1",
      staged: false,
      failure: null,
    });
  });

  it("reports a restore that waits for the next start without having failed", async () => {
    backups.staged = OFFERED;

    expect(await readRestoreStatus(deps())).toEqual({
      bootId: "boot-1",
      staged: true,
      failure: null,
    });
  });

  it("reports why a start failed to swap the waiting restore in", async () => {
    backups.staged = OFFERED;
    backups.failure = { code: "SWAP_FAILED", at: NOW };

    expect(await readRestoreStatus(deps())).toEqual({
      bootId: "boot-1",
      staged: true,
      failure: { code: "SWAP_FAILED", at: NOW },
    });
  });

  it("ignores a failure note left behind once nothing waits any more", async () => {
    backups.failure = { code: "SWAP_FAILED", at: NOW };

    expect((await readRestoreStatus(deps())).failure).toBeNull();
  });
});

describe("discardStagedRestore", () => {
  it("discards a waiting backup and says so in the log", async () => {
    backups.staged = OFFERED;
    backups.failure = { code: "SWAP_FAILED", at: new Date("2026-11-01T08:00:00.000Z") };

    await discardStagedRestore(deps());

    expect(backups.staged).toBeNull();
    expect(backups.failure).toBeNull();
    expect(backups.register).toBe(REGISTER);
    expect(audit.entries).toEqual([
      { what: "backup.restoreDiscarded", changedFields: [], when: NOW, why: "failure=SWAP_FAILED" },
    ]);
  });

  it("logs a discarded backup that had not failed with no reason", async () => {
    backups.staged = OFFERED;

    await discardStagedRestore(deps());

    expect(audit.entries).toEqual([
      { what: "backup.restoreDiscarded", changedFields: [], when: NOW, why: "" },
    ]);
  });

  it("leaves the next start nothing to swap in", async () => {
    backups.staged = OFFERED;

    await discardStagedRestore(deps());

    expect(await applyStagedRestore(deps())).toBeNull();
    expect(backups.register).toBe(REGISTER);
  });

  it("logs nothing when no backup was waiting, as after a second tab discarded it", async () => {
    backups.failure = { code: "SWAP_FAILED", at: NOW };

    await discardStagedRestore(deps());

    expect(audit.entries).toEqual([]);
    expect(backups.failure).toBeNull();
  });
});
