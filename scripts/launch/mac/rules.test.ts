import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { folderProblem, installProblem, nodeProblem } from "./rules.mjs";

const HOME = "/Users/df";

describe("the project folder", () => {
  it.each(["Desktop", "Documents", "Downloads", "Library/Mobile Documents/com~apple~CloudDocs"])(
    "is refused in %s",
    (folder) => {
      expect(folderProblem(`${HOME}/${folder}/FD-Management`, HOME)).toContain("Move");
      expect(folderProblem(`${HOME}/${folder}`, HOME)).toContain("Move");
    },
  );

  it("is accepted elsewhere, even under a name that merely begins like one of them", () => {
    expect(folderProblem(`${HOME}/FD-Management`, HOME)).toBeNull();
    expect(folderProblem(`${HOME}/Documents-FD`, HOME)).toBeNull();
  });
});

describe("the Node the icon will use", () => {
  it.each([
    `${HOME}/.nvm/versions/node/v26.15.1/bin/node`,
    `${HOME}/Library/Application Support/fnm/node-versions/v26.15.1/installation/bin/node`,
    "/opt/homebrew/Cellar/node/26.15.1/bin/node",
  ])("is refused at %s, a path that goes with its version", (path) => {
    expect(nodeProblem(path)).toContain("nodejs.org");
    expect(nodeProblem(path)).toContain("bash scripts/install-mac.sh");
  });

  it("is accepted where the official installer puts it", () => {
    expect(nodeProblem("/usr/local/bin/node")).toBeNull();
  });
});

describe("before an installation", () => {
  let root: string;
  const facts = {
    home: HOME,
    node: "/usr/local/bin/node",
    nodeGiven: false,
    machine: { nodeVersion: "26.15.1", platform: "darwin", arch: "arm64" },
    running: false,
  };
  const check = (changed: Partial<typeof facts> = {}) =>
    installProblem({ ...facts, root, ...changed });

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "fd-install-"));
    writeFileSync(join(root, ".nvmrc"), "26\n");
    mkdirSync(join(root, "prisma/migrations/20260101000000_init"), { recursive: true });
    mkdirSync(join(root, "data"));
  });

  afterEach(() => rmSync(root, { recursive: true, force: true }));

  function packagesOf(system: string): void {
    mkdirSync(join(root, `node_modules/@next/swc-${system}`), { recursive: true });
  }

  function register(...migrations: string[]): void {
    const database = new DatabaseSync(join(root, "data/fd.db"));
    database.exec(
      "CREATE TABLE _prisma_migrations (migration_name TEXT, finished_at DATETIME, rolled_back_at DATETIME)",
    );
    const insert = database.prepare("INSERT INTO _prisma_migrations VALUES (?, 1, NULL)");
    migrations.forEach((name) => insert.run(name));
    database.close();
  }

  it("accepts a fresh copy without packages, configuration or register", async () => {
    expect(await check()).toBeNull();
  });

  it("accepts a repeat over an installation that fits", async () => {
    packagesOf("darwin-arm64");
    register("20260101000000_init");
    expect(await check()).toBeNull();
  });

  it("refuses any system but macOS", async () => {
    const machine = { ...facts.machine, platform: "linux" };
    expect(await check({ machine })).toContain("macOS");
  });

  it("refuses another Node major", async () => {
    const machine = { ...facts.machine, nodeVersion: "24.1.0" };
    expect(await check({ machine })).toContain("26");
  });

  it("refuses a Node that moves, unless the maintainer named it", async () => {
    const node = "/opt/homebrew/Cellar/node/26.15.1/bin/node";
    expect(await check({ node })).toContain("nodejs.org");
    expect(await check({ node, nodeGiven: true })).toBeNull();
  });

  it("refuses packages of another system and advises a copy", async () => {
    packagesOf("linux-arm64-gnu");
    expect(await check()).toContain("separate copy");
    expect(readdirSync(join(root, "node_modules/@next"))).toEqual(["swc-linux-arm64-gnu"]);
  });

  it("refuses a register that needs a migration, and leaves it byte for byte", async () => {
    register();
    const before = readFileSync(join(root, "data/fd.db"));
    expect(await check()).toContain("backup");
    expect(readFileSync(join(root, "data/fd.db")).equals(before)).toBe(true);
  });

  it("refuses a register from a newer software", async () => {
    register("20260101000000_init", "20270101000000_newer");
    expect(await check()).toContain("backup");
  });

  it("finds the register where .env puts it", async () => {
    writeFileSync(join(root, ".env"), `DATABASE_URL="file:${join(root, "data/fd.db")}"\n`);
    register();
    expect(await check()).toContain("backup");
  });

  it("refuses while the software runs", async () => {
    expect(await check({ running: true })).toContain("running");
  });
});
