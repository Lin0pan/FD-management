import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LOG_LIMIT_BYTES, prepareLog } from "./log.mjs";

let folder: string;
let log: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "fd-log-"));
  log = join(folder, "logs", "fd.log");
  prepareLog(log);
});

afterEach(() => rmSync(folder, { recursive: true, force: true }));

describe("the log before a start", () => {
  it("has its folder made, because launchd would not", () => {
    expect(existsSync(join(folder, "logs"))).toBe(true);
  });

  it("goes on in the same file up to the limit", () => {
    writeFileSync(log, "x".repeat(LOG_LIMIT_BYTES));
    prepareLog(log);
    expect(existsSync(log)).toBe(true);
    expect(existsSync(`${log}.1`)).toBe(false);
  });

  it("begins a new file above the limit and keeps only the previous one", () => {
    writeFileSync(`${log}.1`, "oldest");
    writeFileSync(log, "x".repeat(LOG_LIMIT_BYTES + 1));
    prepareLog(log);
    expect(existsSync(log)).toBe(false);
    expect(readFileSync(`${log}.1`, "utf8")).toHaveLength(LOG_LIMIT_BYTES + 1);
  });
});
