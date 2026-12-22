/**
 * Integration tests for the file-backed backup adapter — test-after, against throwaway SQLite files
 * (CLAUDE.md). What the fakes cannot state: that a snapshot is a database the software can open
 * again, that the checksums recomputed here are the ones Prisma recorded, and that the swap leaves
 * the restored register in place of the old one with a copy of the old one kept.
 */

import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { compareMigrationHistories, safetyCopyFileName } from "@/domain/backup/backup";
import { BackupMigrationFailed } from "@/domain/errors";
import { clearRegister, migrateThrowawayDatabase } from "../prisma/test-support";
import { FileDatabaseBackups, databaseFileFromUrl, prismaCliMigration } from "./database-backups";

const MIGRATIONS = resolve("prisma/migrations");
const WHEN = new Date("2026-11-03T13:05:00.000Z");

let directory: string;
let databaseFile: string;
let prisma: PrismaClient;
let backups: FileDatabaseBackups;

/** A marker row, so a file can be told apart by what it holds. */
async function mark(client: PrismaClient, what: string): Promise<void> {
  await client.auditEntry.create({ data: { what, changedFields: "", when: WHEN, why: "" } });
}

const CREATED = {
  what: "backup.created",
  changedFields: [],
  when: WHEN,
  why: "file=fd-backup_2026-11-03_14-05_v0.5.0.db",
};

async function marksIn(file: string): Promise<string[]> {
  const client = new PrismaClient({ datasourceUrl: `file:${file}` });
  try {
    const rows = await client.auditEntry.findMany({ orderBy: { id: "asc" } });
    return rows.map((row) => row.what);
  } finally {
    await client.$disconnect();
  }
}

function adapter(client: PrismaClient): FileDatabaseBackups {
  return new FileDatabaseBackups({
    prisma: client,
    databaseFile,
    migrationsDirectory: MIGRATIONS,
    safetyCopyDirectory: join(directory, "sicherheitskopien"),
  });
}

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), "fd-backup-"));
  databaseFile = join(directory, "fd.db");
  migrateThrowawayDatabase(`file:${databaseFile}`);
  prisma = new PrismaClient({ datasourceUrl: `file:${databaseFile}` });
  backups = adapter(prisma);
}, 60_000);

afterAll(async () => {
  await prisma.$disconnect();
  rmSync(directory, { recursive: true, force: true });
});

beforeEach(async () => {
  await prisma.auditEntry.deleteMany();
  await backups.discardCandidate();
});

describe("snapshot", () => {
  it("is an SQLite file holding what the register held", async () => {
    await mark(prisma, "before.snapshot");

    const { content } = await backups.snapshot(CREATED);

    const copy = join(directory, "copy.db");
    writeFileSync(copy, content);
    expect((await marksIn(copy))[0]).toBe("before.snapshot");
  });

  it("carries its own backup.created entry, and the register does not", async () => {
    const { content } = await backups.snapshot(CREATED);

    const copy = join(directory, "copy.db");
    writeFileSync(copy, content);
    const client = new PrismaClient({ datasourceUrl: `file:${copy}` });
    try {
      const entries = await client.auditEntry.findMany();
      expect(entries.map(({ what, when, why }) => ({ what, when, why }))).toEqual([
        { what: CREATED.what, when: WHEN, why: CREATED.why },
      ]);
    } finally {
      await client.$disconnect();
    }
    expect(await backups.lastCreatedAt()).toBeNull();
  });

  it("is inspected as a restore candidate would be, entry and all", async () => {
    const { inspection } = await backups.snapshot(CREATED);

    expect(inspection?.intact).toBe(true);
    expect(
      compareMigrationHistories(inspection?.migrations ?? [], await backups.softwareMigrations()),
    ).toEqual({ kind: "CURRENT" });
  });

  it("leaves no temporary file behind", async () => {
    await backups.snapshot(CREATED);

    expect(readdirSync(directory).filter((name) => name.includes("snapshot"))).toEqual([]);
  });
});

describe("lastCreatedAt", () => {
  it("is the newest backup.created entry, and null without one", async () => {
    expect(await backups.lastCreatedAt()).toBeNull();

    await prisma.auditEntry.create({
      data: { what: "backup.created", changedFields: "", when: WHEN, why: "" },
    });
    await mark(prisma, "something.else");

    expect(await backups.lastCreatedAt()).toEqual(WHEN);
  });
});

describe("inspectCandidate", () => {
  it("reads a snapshot of this software as the very version it ships", async () => {
    await backups.receiveCandidate((await backups.snapshot(CREATED)).content);

    const inspection = await backups.inspectCandidate();

    expect(inspection?.intact).toBe(true);
    expect(
      compareMigrationHistories(inspection?.migrations ?? [], await backups.softwareMigrations()),
    ).toEqual({ kind: "CURRENT" });
  });

  it("is null for a file that is not SQLite", async () => {
    await backups.receiveCandidate(new TextEncoder().encode("Kundenliste;Name;Adresse\n"));

    expect(await backups.inspectCandidate()).toBeNull();
  });

  it("finds no history in an SQLite file without a migration table", async () => {
    await backups.receiveCandidate((await backups.snapshot(CREATED)).content);
    const candidate = `${databaseFile}.restore-candidate`;
    const client = new PrismaClient({ datasourceUrl: `file:${candidate}` });
    await client.$executeRawUnsafe("DROP TABLE _prisma_migrations");
    await client.$disconnect();

    expect(await backups.inspectCandidate()).toEqual({ intact: true, migrations: [] });
  });

  it("finds a file damaged past its header not intact", async () => {
    const { content } = await backups.snapshot(CREATED);
    const damaged = new Uint8Array(content);
    damaged.fill(0xab, 100);
    await backups.receiveCandidate(damaged);

    expect((await backups.inspectCandidate())?.intact).toBe(false);
  });
});

describe("summariseCandidate", () => {
  const STARTED = new Date("2026-10-08T12:00:00.000Z");
  const LATER = new Date("2026-10-10T12:00:00.000Z");

  async function household(customerNumber: number, status: string): Promise<void> {
    await prisma.customer.create({
      data: {
        customerNumber,
        firstName: "Ada",
        lastName: "Muster",
        firstNameFolded: "ada",
        lastNameFolded: "muster",
        birthDate: new Date("1980-01-01T00:00:00.000Z"),
        street: "Weg",
        houseNumber: "1",
        zip: "33129",
        city: "Delbrück",
        status,
      },
    });
  }

  async function session(startedAt: Date, ended: Date | null, discarded = false): Promise<void> {
    await prisma.distributionSession.create({
      data: {
        startedAt,
        endedAt: ended,
        discardedAt: discarded ? ended : null,
        groups: "RED",
      },
    });
  }

  afterAll(() => clearRegister(prisma));

  it("reads the date, the households and the last session of a seeded register", async () => {
    await clearRegister(prisma);
    await household(1, "ACTIVE");
    await household(2, "BLOCKED");
    await household(3, "ARCHIVED");
    await session(STARTED, new Date("2026-10-08T15:00:00.000Z"));
    await session(LATER, new Date("2026-10-10T15:00:00.000Z"));
    await session(new Date("2026-10-11T12:00:00.000Z"), new Date("2026-10-11T13:00:00.000Z"), true);
    await session(new Date("2026-10-12T12:00:00.000Z"), null);
    await backups.receiveCandidate((await backups.snapshot(CREATED)).content);

    expect(await backups.summariseCandidate()).toEqual({
      takenAt: WHEN,
      households: 2,
      lastSessionStartedAt: LATER,
    });
  });

  it("says nothing it does not know for a register with no backup and no session", async () => {
    await clearRegister(prisma);
    const copy = join(directory, "bare.db");
    await prisma.$executeRaw`VACUUM INTO ${copy}`;
    await backups.receiveCandidate(readFileSync(copy));
    rmSync(copy);

    expect(await backups.summariseCandidate()).toEqual({
      takenAt: null,
      households: 0,
      lastSessionStartedAt: null,
    });
  });
});

describe("candidateToken", () => {
  it("names the candidate's bytes, and is null once it is gone", async () => {
    await backups.receiveCandidate(new Uint8Array([1, 2, 3]));
    const first = await backups.candidateToken();
    await backups.receiveCandidate(new Uint8Array([1, 2, 4]));

    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(await backups.candidateToken()).not.toBe(first);

    await backups.discardCandidate();
    expect(await backups.candidateToken()).toBeNull();
  });

  it("is unchanged by reading the summary, so a checked file can still be staged", async () => {
    await backups.receiveCandidate((await backups.snapshot(CREATED)).content);
    const before = await backups.candidateToken();

    await backups.summariseCandidate();

    expect(await backups.candidateToken()).toBe(before);
  });
});

describe("migrateCandidate", () => {
  it("brings an empty database up to this version", async () => {
    await backups.receiveCandidate(new Uint8Array());

    await backups.migrateCandidate();

    // An empty file has no header until a migration writes one.
    const inspection = await backups.inspectCandidate();
    expect(
      compareMigrationHistories(inspection?.migrations ?? [], await backups.softwareMigrations()),
    ).toEqual({ kind: "CURRENT" });
  }, 60_000);

  it("reports a failed migration as a domain error", async () => {
    const failing = new FileDatabaseBackups({
      prisma,
      databaseFile,
      migrationsDirectory: MIGRATIONS,
      safetyCopyDirectory: join(directory, "sicherheitskopien"),
      migrate: () => Promise.reject(new Error("migration exploded")),
    });
    await failing.receiveCandidate(new Uint8Array());

    await expect(failing.migrateCandidate()).rejects.toThrow(BackupMigrationFailed);
  });
});

describe("canMigrate", () => {
  it("finds the CLI this repository installs", async () => {
    expect(prismaCliMigration(process.cwd())).not.toBeNull();
    expect(await backups.canMigrate()).toBe(true);
  });

  it("is false where no CLI resolves, and a migration is then refused", async () => {
    expect(prismaCliMigration(directory)).toBeNull();
    const without = new FileDatabaseBackups({
      prisma,
      databaseFile,
      migrationsDirectory: MIGRATIONS,
      safetyCopyDirectory: join(directory, "sicherheitskopien"),
      migrate: null,
    });

    expect(await without.canMigrate()).toBe(false);
    await expect(without.migrateCandidate()).rejects.toThrow(BackupMigrationFailed);
  });
});

describe("staging and the start-up swap", () => {
  it("swaps the staged restore in and keeps a copy of the register it replaced", async () => {
    await mark(prisma, "in.the.backup");
    await backups.receiveCandidate((await backups.snapshot(CREATED)).content);
    await mark(prisma, "after.the.backup");

    await backups.stageCandidate();
    expect(await backups.hasStagedRestore()).toBe(true);
    expect(existsSync(`${databaseFile}.restore-candidate`)).toBe(false);

    // At start-up nothing has opened the register yet.
    await prisma.$disconnect();
    const startup = adapter(new PrismaClient({ datasourceUrl: `file:${databaseFile}` }));
    await startup.preserveCurrent("safety.db");
    await startup.swapInStaged();

    expect(await startup.hasStagedRestore()).toBe(false);
    expect(await marksIn(databaseFile)).toEqual(["in.the.backup", "backup.created"]);
    expect(await startup.lastCreatedAt()).toEqual(WHEN);
    expect(await marksIn(join(directory, "sicherheitskopien", "safety.db"))).toEqual([
      "in.the.backup",
      "after.the.backup",
    ]);
    expect(readFileSync(databaseFile).subarray(0, 15).toString()).toBe("SQLite format 3");
  });
});

describe("the failure note", () => {
  const note = (): string => `${databaseFile}.restore-failed`;

  beforeEach(async () => {
    await backups.clearRestoreFailure();
  });

  it("is written beside the register as a code and an instant, and read back", async () => {
    await backups.recordRestoreFailure({ code: "SWAP_FAILED", at: WHEN });

    expect(JSON.parse(readFileSync(note(), "utf8"))).toEqual({
      code: "SWAP_FAILED",
      at: "2026-11-03T13:05:00.000Z",
    });
    expect(await backups.restoreFailure()).toEqual({ code: "SWAP_FAILED", at: WHEN });
  });

  it("is absent until a failure is recorded, and gone once cleared", async () => {
    expect(await backups.restoreFailure()).toBeNull();

    await backups.recordRestoreFailure({ code: "SAFETY_COPY_FAILED", at: WHEN });
    await backups.clearRestoreFailure();

    expect(existsSync(note())).toBe(false);
    expect(await backups.restoreFailure()).toBeNull();
  });

  it("reads a note it cannot make sense of as an unknown failure", async () => {
    writeFileSync(note(), "{ not json");

    expect(await backups.restoreFailure()).toMatchObject({ code: "UNKNOWN" });

    writeFileSync(note(), JSON.stringify({ code: "DISK_ON_FIRE", at: "yesterday" }));

    expect(await backups.restoreFailure()).toMatchObject({ code: "UNKNOWN" });
  });
});

describe("discardStaged", () => {
  it("removes the staged restore and leaves the register alone", async () => {
    await mark(prisma, "kept");
    await backups.receiveCandidate((await backups.snapshot(CREATED)).content);
    await backups.stageCandidate();

    await backups.discardStaged();

    expect(await backups.hasStagedRestore()).toBe(false);
    expect(existsSync(`${databaseFile}.restore-staged`)).toBe(false);
    expect(await marksIn(databaseFile)).toEqual(["kept"]);
  });
});

describe("preserveCurrent", () => {
  it("leaves three safety copies after a fourth restore, the oldest gone", async () => {
    const folder = join(directory, "pruned");
    const pruning = new FileDatabaseBackups({
      prisma,
      databaseFile,
      migrationsDirectory: MIGRATIONS,
      safetyCopyDirectory: folder,
    });
    const names = [1, 2, 3, 4].map((day) =>
      safetyCopyFileName(new Date(`2026-11-0${day}T10:00:00.000Z`), "0.5.0"),
    );

    for (const name of names) {
      await pruning.preserveCurrent(name);
    }

    expect(readdirSync(folder).sort()).toEqual(names.slice(1));
  });
});

describe("databaseFileFromUrl", () => {
  it("reads a relative URL against prisma/, as the CLI does", () => {
    expect(databaseFileFromUrl("file:../data/fd.db", "/srv/fd")).toBe("/srv/fd/data/fd.db");
  });

  it("keeps an absolute URL and drops its query", () => {
    expect(databaseFileFromUrl("file:/tmp/x.db?connection_limit=1", "/srv/fd")).toBe("/tmp/x.db");
  });
});
