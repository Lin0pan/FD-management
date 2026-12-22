/**
 * Integration tests for backups of a register that holds something — test-after, against throwaway
 * SQLite files (CLAUDE.md). `database-backups.test.ts` proves the adapter's mechanics on near-empty
 * files; these prove what DF would lose if it were wrong: a backup taken mid-write, an older backup
 * brought up to a newer schema, and a migration that fails half-way.
 *
 * "A newer version" is a **copy** of `prisma/` with one more migration, run by the real CLI through
 * `prismaCliMigration` — the same code path the restore uses, so nothing here is a fake of Prisma.
 */

import { createHash } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { checkBackup } from "@/application/backup/check-backup";
import { BackupMigrationFailed } from "@/domain/errors";
import { PrismaDistributionSessionRepository } from "../prisma/distribution-session-repository";
import { clearRegister, migrateThrowawayDatabase } from "../prisma/test-support";
import { FileDatabaseBackups, prismaCliMigration } from "./database-backups";

const CREATED = {
  what: "backup.created",
  changedFields: [],
  when: new Date("2026-11-03T13:05:00.000Z"),
  why: "file=fd-backup_2026-11-03_14-05_v0.5.0.db",
};

let directory: string;
let databaseFile: string;
let prisma: PrismaClient;

/**
 * A project root whose `prisma/` is this repository's plus one migration. `node_modules` is linked,
 * not copied, so the CLI that `prismaCliMigration` resolves from the root is the installed one.
 */
function newerSoftware(name: string, sql: string): string {
  const root = join(directory, name);
  cpSync(resolve("prisma"), join(root, "prisma"), { recursive: true });
  const migration = join(root, "prisma", "migrations", "29991231000000_test_only");
  mkdirSync(migration);
  writeFileSync(join(migration, "migration.sql"), sql);
  symlinkSync(resolve("node_modules"), join(root, "node_modules"), "dir");
  return root;
}

function backupsFor(root: string): FileDatabaseBackups {
  return new FileDatabaseBackups({
    prisma,
    databaseFile,
    migrationsDirectory: join(root, "prisma", "migrations"),
    safetyCopyDirectory: join(directory, "sicherheitskopien"),
    migrate: prismaCliMigration(root),
  });
}

const sessions = () => new PrismaDistributionSessionRepository(prisma);

async function withClient<T>(file: string, work: (client: PrismaClient) => Promise<T>): Promise<T> {
  const client = new PrismaClient({ datasourceUrl: `file:${file}` });
  try {
    return await work(client);
  } finally {
    await client.$disconnect();
  }
}

/** Two households, one afternoon, a hand-out each — what a backup exists to carry. */
async function seed(): Promise<void> {
  const session = await prisma.distributionSession.create({
    data: {
      startedAt: new Date("2026-10-08T12:00:00.000Z"),
      endedAt: new Date("2026-10-08T15:00:00.000Z"),
      groups: "RED",
    },
  });
  for (const customerNumber of [1, 3]) {
    const customer = await prisma.customer.create({
      data: {
        customerNumber,
        firstName: "Ada",
        lastName: `Muster${customerNumber}`,
        firstNameFolded: "ada",
        lastNameFolded: `muster${customerNumber}`,
        birthDate: new Date("1980-01-01T00:00:00.000Z"),
        street: "Weg",
        houseNumber: "1",
        zip: "33129",
        city: "Delbrück",
        status: "ACTIVE",
      },
    });
    await prisma.distributionRecord.create({
      data: {
        customerId: customer.id,
        sessionId: session.id,
        date: new Date("2026-10-08T00:00:00.000Z"),
        showedUp: true,
        paidCents: 300,
        priceCents: 300,
      },
    });
  }
}

/** Every household and hand-out, by what identifies it rather than by count alone. */
async function contents(client: PrismaClient) {
  const [customers, handouts] = await Promise.all([
    client.customer.findMany({ orderBy: { id: "asc" }, select: { id: true, lastName: true } }),
    client.distributionRecord.findMany({
      orderBy: { id: "asc" },
      select: { id: true, customerId: true, sessionId: true, paidCents: true },
    }),
  ]);
  return { customers, handouts };
}

const sha256 = (file: string): string =>
  createHash("sha256").update(readFileSync(file)).digest("hex");

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), "fd-backup-data-"));
  databaseFile = join(directory, "fd.db");
  migrateThrowawayDatabase(`file:${databaseFile}`);
  prisma = new PrismaClient({ datasourceUrl: `file:${databaseFile}` });
}, 60_000);

afterAll(async () => {
  await prisma.$disconnect();
  rmSync(directory, { recursive: true, force: true });
});

beforeEach(async () => {
  await clearRegister(prisma);
  await prisma.auditEntry.deleteMany();
});

describe("a backup of a register in use", () => {
  it("holds whole transactions only, while another connection writes", async () => {
    const backups = backupsFor(process.cwd());
    const writer = new PrismaClient({ datasourceUrl: `file:${databaseFile}` });
    let writing = true;
    let written = 0;
    // Each transaction writes a pair, so a copy that caught one half-way has an odd row out.
    const writes = (async () => {
      while (writing) {
        await writer.$transaction([
          writer.auditEntry.create({
            data: { what: "pair.first", changedFields: "", when: CREATED.when, why: "" },
          }),
          writer.auditEntry.create({
            data: { what: "pair.second", changedFields: "", when: CREATED.when, why: "" },
          }),
        ]);
        written += 1;
      }
    })();

    try {
      const copies: Uint8Array[] = [];
      for (let i = 0; i < 5; i += 1) {
        const { content, inspection } = await backups.snapshot(CREATED);
        expect(inspection?.intact).toBe(true);
        copies.push(content);
      }
      writing = false;
      await writes;
      expect(written).toBeGreaterThan(0);

      for (const [i, content] of copies.entries()) {
        const copy = join(directory, `mid-write-${i}.db`);
        writeFileSync(copy, content);
        const [first, second] = await withClient(copy, (client) =>
          Promise.all(
            ["pair.first", "pair.second"].map((what) =>
              client.auditEntry.count({ where: { what } }),
            ),
          ),
        );
        expect(first).toBe(second);
      }
    } finally {
      writing = false;
      await writes;
      await writer.$disconnect();
    }
  }, 60_000);
});

describe("checking an older backup", () => {
  it("finds it behind, migrates it, and keeps every household and hand-out", async () => {
    await seed();
    const before = await contents(prisma);
    const older = (await backupsFor(process.cwd()).snapshot(CREATED)).content;
    const newer = backupsFor(
      newerSoftware("nullable-column", 'ALTER TABLE "Customer" ADD COLUMN "testOnly" TEXT;\n'),
    );

    const check = await checkBackup({ backups: newer, sessions: sessions() }, older);

    expect(check.migrationsApplied).toBe(1);
    expect(check.households).toBe(2);
    const candidate = `${databaseFile}.restore-candidate`;
    expect(await withClient(candidate, contents)).toEqual(before);
    const columns = await withClient(candidate, (client) =>
      client.$queryRawUnsafe<{ name: string }[]>(`SELECT name FROM pragma_table_info('Customer')`),
    );
    expect(columns.map((column) => column.name)).toContain("testOnly");
    await newer.discardCandidate();
  }, 60_000);

  it("leaves the live register untouched when the migration fails", async () => {
    await seed();
    const older = (await backupsFor(process.cwd()).snapshot(CREATED)).content;
    const broken = backupsFor(
      newerSoftware("broken", 'ALTER TABLE "NoSuchTable" ADD COLUMN "x" TEXT;\n'),
    );
    const before = await contents(prisma);
    await prisma.$disconnect();
    const bytes = sha256(databaseFile);

    await expect(checkBackup({ backups: broken, sessions: sessions() }, older)).rejects.toThrow(
      BackupMigrationFailed,
    );

    expect(sha256(databaseFile)).toBe(bytes);
    expect(await contents(prisma)).toEqual(before);
    expect(await broken.candidateToken()).toBeNull();
    expect(await broken.hasStagedRestore()).toBe(false);
  }, 60_000);
});
