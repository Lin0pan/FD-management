import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isRegisterLost, preflight } from "./preflight.mjs";

const MIGRATIONS = ["20260101000000_init", "20260202000000_second"];
const MACHINE = { nodeVersion: "26.15.1", platform: "darwin", arch: "arm64" };

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "fd preflight ü-"));
  writeFileSync(join(root, ".nvmrc"), "26\n");
  writeFileSync(join(root, ".env"), 'DATABASE_URL="file:../data/fd.db"\n');
  for (const folder of [
    "node_modules/next",
    "node_modules/@next/env",
    "node_modules/@next/swc-darwin-arm64",
    ".next",
    "data",
    ...MIGRATIONS.map((name) => `prisma/migrations/${name}`),
  ]) {
    mkdirSync(join(root, folder), { recursive: true });
  }
  writeFileSync(join(root, "prisma/migrations/migration_lock.toml"), "");
  writeFileSync(join(root, ".next/BUILD_ID"), "synthetic");
  register(MIGRATIONS.map((name) => ({ name })));
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

interface Applied {
  readonly name: string;
  readonly finished?: boolean;
  readonly rolledBack?: boolean;
}

/** A register in WAL mode, as the software leaves it. */
function register(applied: readonly Applied[]): void {
  rmSync(join(root, "data"), { recursive: true });
  mkdirSync(join(root, "data"));
  const database = new DatabaseSync(join(root, "data/fd.db"));
  database.exec("PRAGMA journal_mode = WAL");
  database.exec(
    "CREATE TABLE _prisma_migrations (migration_name TEXT, finished_at DATETIME, rolled_back_at DATETIME)",
  );
  const insert = database.prepare("INSERT INTO _prisma_migrations VALUES (?, ?, ?)");
  for (const { name, finished = true, rolledBack = false } of applied) {
    insert.run(name, finished ? 1 : null, rolledBack ? 1 : null);
  }
  database.close();
}

function remove(path: string): void {
  rmSync(join(root, path), { recursive: true });
}

describe("while the software runs", () => {
  it("has its register", () => {
    expect(isRegisterLost(root)).toBe(false);
  });

  it("has lost it when the file is gone, or only the empty one SQLite makes in its place", () => {
    remove("data/fd.db");
    expect(isRegisterLost(root)).toBe(true);
    writeFileSync(join(root, "data/fd.db"), "");
    expect(isRegisterLost(root)).toBe(true);
  });
});

describe("before a start", () => {
  it("finds nothing wrong with a complete installation", async () => {
    expect(await preflight(root, MACHINE)).toBeNull();
  });

  it("refuses a Node of another major", async () => {
    expect(await preflight(root, { ...MACHINE, nodeVersion: "24.9.0" })).toBe("NODE_VERSION");
  });

  it("refuses when the packages are missing", async () => {
    remove("node_modules");
    expect(await preflight(root, MACHINE)).toBe("PACKAGES_MISSING");
  });

  it("refuses packages installed on another system or for another processor", async () => {
    expect(await preflight(root, { ...MACHINE, platform: "linux" })).toBe("PACKAGES_FOREIGN");
    expect(await preflight(root, { ...MACHINE, arch: "x64" })).toBe("PACKAGES_FOREIGN");
  });

  it("refuses when the configuration is missing or names no register", async () => {
    writeFileSync(join(root, ".env"), "OTHER=1\n");
    expect(await preflight(root, MACHINE)).toBe("ENV_MISSING");
    remove(".env");
    expect(await preflight(root, MACHINE)).toBe("ENV_MISSING");
  });

  it("refuses when the software was not built", async () => {
    remove(".next/BUILD_ID");
    expect(await preflight(root, MACHINE)).toBe("BUILD_MISSING");
  });

  it("refuses a missing register and does not create one", async () => {
    remove("data/fd.db");
    expect(await preflight(root, MACHINE)).toBe("REGISTER_MISSING");
    expect(existsSync(join(root, "data/fd.db"))).toBe(false);
  });

  it("accepts a missing register while a restore waits to become it", async () => {
    remove("data/fd.db");
    writeFileSync(join(root, "data/fd.db.restore-staged"), "");
    expect(await preflight(root, MACHINE)).toBeNull();
  });

  it("refuses a register that lacks a migration of the software", async () => {
    register([{ name: "20260101000000_init" }]);
    expect(await preflight(root, MACHINE)).toBe("REGISTER_MISMATCH");
  });

  it("refuses a register with a migration the software does not know", async () => {
    register([...MIGRATIONS, "20270101000000_newer"].map((name) => ({ name })));
    expect(await preflight(root, MACHINE)).toBe("REGISTER_MISMATCH");
  });

  it("refuses a register whose migration never finished", async () => {
    register([{ name: "20260101000000_init" }, { name: "20260202000000_second", finished: false }]);
    expect(await preflight(root, MACHINE)).toBe("REGISTER_MISMATCH");
  });

  it("does not hold a migration that was rolled back and applied again against it", async () => {
    register([
      { name: "20260202000000_second", finished: false, rolledBack: true },
      ...MIGRATIONS.map((name) => ({ name })),
    ]);
    expect(await preflight(root, MACHINE)).toBeNull();
  });

  it("refuses a register file that is none", async () => {
    remove("data/fd.db");
    writeFileSync(join(root, "data/fd.db"), "not a database at all, merely some text in a file");
    expect(await preflight(root, MACHINE)).toBe("REGISTER_UNREADABLE");
  });

  it("follows DATABASE_URL to an absolute path", async () => {
    writeFileSync(join(root, ".env"), `DATABASE_URL="file:${join(root, "elsewhere.db")}"\n`);
    expect(await preflight(root, MACHINE)).toBe("REGISTER_MISSING");
  });

  it("reports the first thing in the way, since the later ones may follow from it", async () => {
    remove("node_modules");
    remove(".next");
    remove("data/fd.db");
    expect(await preflight(root, MACHINE)).toBe("PACKAGES_MISSING");
  });

  it("leaves the register as it was", async () => {
    const rows = (): unknown => {
      const database = new DatabaseSync(join(root, "data/fd.db"));
      const all = database.prepare("SELECT * FROM _prisma_migrations").all();
      database.close();
      return all;
    };
    const before = rows();
    await preflight(root, MACHINE);
    expect(rows()).toEqual(before);
    expect(readdirSync(join(root, "data"))).toContain("fd.db");
  });
});
