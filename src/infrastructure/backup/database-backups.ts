import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { mkdir, open, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { isAbsolute, join, resolve } from "node:path";
import { promisify } from "node:util";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import type {
  AuditEntry,
  BackupInspection,
  BackupSnapshot,
  CandidateSummary,
  DatabaseBackups,
  RestoreFailure,
} from "@/application/ports";
import {
  RESTORE_FAILURE_CODES,
  SAFETY_COPIES_KEPT,
  safetyCopiesToDelete,
  type MigrationRecord,
} from "@/domain/backup/backup";
import { BackupMigrationFailed } from "@/domain/errors";
import { PrismaAuditLog } from "../prisma/audit-log";

/** The first sixteen bytes of every SQLite 3 database file. */
const SQLITE_HEADER = "SQLite format 3\u0000";

/** The files SQLite may keep beside a database while, or after, it is open. */
const SIDECARS = ["-wal", "-shm", "-journal"];

/** The failure note as written; one a later version cannot read is shown as an unknown failure. */
const failureNote = z.object({ code: z.enum(RESTORE_FAILURE_CODES), at: z.iso.datetime() });

/** Runs `prisma migrate deploy` against one file. Injectable, so a test can make it fail. */
export type MigrateDatabase = (databaseFile: string) => Promise<void>;

/**
 * `prisma migrate deploy` run by this very Node on the CLI in `node_modules`, the way
 * `scripts/start.mjs` starts Next — no `npx`, so no shell and no Windows `.cmd` hurdle. `null` where
 * the CLI is not installed, which is what {@link DatabaseBackups.canMigrate} reports.
 *
 * Resolved from the project root rather than from this module: in the server build this file is a
 * bundled chunk, and `import.meta.url` would name the chunk.
 */
export function prismaCliMigration(projectRoot: string): MigrateDatabase | null {
  let cli: string;
  try {
    cli = createRequire(join(projectRoot, "package.json")).resolve("prisma/build/index.js");
  } catch {
    return null;
  }
  return async (databaseFile) => {
    await promisify(execFile)(process.execPath, [cli, "migrate", "deploy"], {
      cwd: projectRoot,
      env: { ...process.env, DATABASE_URL: `file:${databaseFile}` },
    });
  };
}

export interface FileDatabaseBackupsOptions {
  /** The client on the live register. Never used by the start-up swap, which runs before it opens. */
  readonly prisma: PrismaClient;
  /** Absolute path of the register file. The candidate and the staged restore live beside it. */
  readonly databaseFile: string;
  readonly migrationsDirectory: string;
  readonly safetyCopyDirectory: string;
  /** `null` where nothing can migrate a backup; the CLI from the working directory by default. */
  readonly migrate?: MigrateDatabase | null;
}

/** A client on a file other than the register, closed again whatever `work` does. */
async function withDatabase<T>(
  file: string,
  work: (client: PrismaClient) => Promise<T>,
): Promise<T> {
  const client = new PrismaClient({ datasourceUrl: `file:${file}` });
  try {
    return await work(client);
  } finally {
    await client.$disconnect();
  }
}

async function removeWithSidecars(file: string): Promise<void> {
  await Promise.all(
    [file, ...SIDECARS.map((suffix) => file + suffix)].map((f) => rm(f, { force: true })),
  );
}

async function hasSqliteHeader(file: string): Promise<boolean> {
  const handle = await open(file, "r");
  try {
    const header = Buffer.alloc(SQLITE_HEADER.length);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    return bytesRead === header.length && header.toString("latin1") === SQLITE_HEADER;
  } finally {
    await handle.close();
  }
}

interface MigrationRow {
  migration_name: string;
  checksum: string;
  finished_at: unknown;
  rolled_back_at: unknown;
}

/** What a restore checks a file for; `null` when it is not SQLite at all. */
async function inspectDatabaseFile(file: string): Promise<BackupInspection | null> {
  if (!(await hasSqliteHeader(file))) {
    return null;
  }
  try {
    return await withDatabase(file, async (client) => {
      const check =
        await client.$queryRawUnsafe<{ integrity_check: string }[]>("PRAGMA integrity_check");
      const intact = check.length === 1 && check[0]?.integrity_check === "ok";
      const tables = await client.$queryRawUnsafe<{ name: string }[]>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = '_prisma_migrations'",
      );
      if (tables.length === 0) {
        return { intact, migrations: [] };
      }
      const rows = await client.$queryRawUnsafe<MigrationRow[]>(
        "SELECT migration_name, checksum, finished_at, rolled_back_at FROM _prisma_migrations",
      );
      const applied = rows.filter((row) => row.rolled_back_at === null);
      const unfinished = applied.some((row) => row.finished_at === null);
      return {
        intact: intact && !unfinished,
        migrations: applied.map((row) => ({ name: row.migration_name, checksum: row.checksum })),
      };
    });
  } catch {
    // A file damaged badly enough fails on open or on the first page read rather than in the check.
    return { intact: false, migrations: [] };
  }
}

/**
 * The SQLite-file {@link DatabaseBackups}. Every copy is made with `VACUUM INTO`, which reads through
 * an open WAL and writes one self-contained file — a plain file copy of a register in use could
 * capture half a transaction.
 */
export class FileDatabaseBackups implements DatabaseBackups {
  private readonly prisma: PrismaClient;
  private readonly databaseFile: string;
  private readonly candidateFile: string;
  private readonly stagedFile: string;
  private readonly failureFile: string;
  private readonly migrationsDirectory: string;
  private readonly safetyCopyDirectory: string;
  private readonly migrate: MigrateDatabase | null;

  constructor(options: FileDatabaseBackupsOptions) {
    this.prisma = options.prisma;
    this.databaseFile = options.databaseFile;
    this.candidateFile = `${options.databaseFile}.restore-candidate`;
    this.stagedFile = `${options.databaseFile}.restore-staged`;
    this.failureFile = `${options.databaseFile}.restore-failed`;
    this.migrationsDirectory = options.migrationsDirectory;
    this.safetyCopyDirectory = options.safetyCopyDirectory;
    this.migrate =
      options.migrate === undefined ? prismaCliMigration(process.cwd()) : options.migrate;
  }

  async snapshot(entry: AuditEntry): Promise<BackupSnapshot> {
    const file = `${this.databaseFile}.snapshot-${randomUUID()}`;
    try {
      await this.prisma.$executeRaw`VACUUM INTO ${file}`;
      await withDatabase(file, (client) => new PrismaAuditLog(client).append(entry));
      // Inspected after the entry is in, so the check is of the very bytes handed out.
      const inspection = await inspectDatabaseFile(file);
      return { content: new Uint8Array(await readFile(file)), inspection };
    } finally {
      await removeWithSidecars(file);
    }
  }

  async lastCreatedAt(): Promise<Date | null> {
    const entry = await this.prisma.auditEntry.findFirst({
      where: { what: "backup.created" },
      orderBy: { when: "desc" },
    });
    return entry?.when ?? null;
  }

  /** Prisma's checksum is the SHA-256 of `migration.sql`, so it is recomputed the same way here. */
  async softwareMigrations(): Promise<ReadonlyArray<MigrationRecord>> {
    const entries = await readdir(this.migrationsDirectory, { withFileTypes: true });
    const records: MigrationRecord[] = [];
    for (const entry of entries.filter((e) => e.isDirectory())) {
      const sql = join(this.migrationsDirectory, entry.name, "migration.sql");
      if (existsSync(sql)) {
        const checksum = createHash("sha256")
          .update(await readFile(sql))
          .digest("hex");
        records.push({ name: entry.name, checksum });
      }
    }
    return records;
  }

  async receiveCandidate(content: Uint8Array): Promise<void> {
    await removeWithSidecars(this.candidateFile);
    await writeFile(this.candidateFile, content);
  }

  inspectCandidate(): Promise<BackupInspection | null> {
    return inspectDatabaseFile(this.candidateFile);
  }

  summariseCandidate(): Promise<CandidateSummary> {
    return withDatabase(this.candidateFile, async (client) => {
      const [created, households, session] = await Promise.all([
        client.auditEntry.findFirst({
          where: { what: "backup.created" },
          orderBy: { when: "desc" },
        }),
        client.customer.count({ where: { status: { not: "ARCHIVED" } } }),
        // Ordered as `PrismaDistributionSessionRepository.lastEnded` orders; discarded ones out.
        client.distributionSession.findFirst({
          where: { discardedAt: null, endedAt: { not: null } },
          orderBy: [{ endedAt: "desc" }, { id: "desc" }],
        }),
      ]);
      return {
        takenAt: created?.when ?? null,
        households,
        lastSessionStartedAt: session?.startedAt ?? null,
      };
    });
  }

  async candidateToken(): Promise<string | null> {
    if (!existsSync(this.candidateFile)) {
      return null;
    }
    return createHash("sha256")
      .update(await readFile(this.candidateFile))
      .digest("hex");
  }

  canMigrate(): Promise<boolean> {
    return Promise.resolve(this.migrate !== null);
  }

  async migrateCandidate(): Promise<void> {
    if (this.migrate === null) {
      throw new BackupMigrationFailed();
    }
    try {
      await this.migrate(this.candidateFile);
    } catch {
      throw new BackupMigrationFailed();
    }
  }

  async discardCandidate(): Promise<void> {
    await removeWithSidecars(this.candidateFile);
  }

  async stageCandidate(): Promise<void> {
    await removeWithSidecars(this.stagedFile);
    await rename(this.candidateFile, this.stagedFile);
  }

  hasStagedRestore(): Promise<boolean> {
    return Promise.resolve(existsSync(this.stagedFile));
  }

  async discardStaged(): Promise<void> {
    await removeWithSidecars(this.stagedFile);
  }

  async recordRestoreFailure(failure: RestoreFailure): Promise<void> {
    await writeFile(
      this.failureFile,
      JSON.stringify({ code: failure.code, at: failure.at.toISOString() }),
    );
  }

  async restoreFailure(): Promise<RestoreFailure | null> {
    if (!existsSync(this.failureFile)) {
      return null;
    }
    let raw: unknown = null;
    try {
      raw = JSON.parse(await readFile(this.failureFile, "utf8"));
    } catch {
      // Unreadable is still a failure; it is only its reason that is lost.
    }
    const note = failureNote.safeParse(raw);
    return note.success
      ? { code: note.data.code, at: new Date(note.data.at) }
      : { code: "UNKNOWN", at: (await stat(this.failureFile)).mtime };
  }

  async clearRestoreFailure(): Promise<void> {
    await rm(this.failureFile, { force: true });
  }

  async preserveCurrent(fileName: string): Promise<void> {
    if (!existsSync(this.databaseFile)) {
      return;
    }
    await mkdir(this.safetyCopyDirectory, { recursive: true });
    const target = join(this.safetyCopyDirectory, fileName);
    await withDatabase(this.databaseFile, (client) => client.$executeRaw`VACUUM INTO ${target}`);
    const stale = safetyCopiesToDelete(await readdir(this.safetyCopyDirectory), SAFETY_COPIES_KEPT);
    await Promise.all(stale.map((name) => rm(join(this.safetyCopyDirectory, name))));
  }

  async swapInStaged(): Promise<void> {
    await Promise.all(SIDECARS.map((suffix) => rm(this.databaseFile + suffix, { force: true })));
    await rename(this.stagedFile, this.databaseFile);
  }
}

/**
 * The register's path from a `file:` URL. A relative one is relative to `prisma/`, where the schema
 * lives — the convention the CLI and the generated client share.
 */
export function databaseFileFromUrl(url: string, projectRoot: string): string {
  const path = url.replace(/^file:/, "").replace(/\?.*$/, "");
  return isAbsolute(path) ? path : resolve(projectRoot, "prisma", path);
}
