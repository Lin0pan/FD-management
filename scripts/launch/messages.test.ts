import { describe, expect, it } from "vitest";
import { notFound, refusal, type Reason } from "./messages.mjs";

/** A record, so that a new reason does not compile before it is listed here. */
const REASONS: Record<Reason, true> = {
  NODE_VERSION: true,
  PACKAGES_MISSING: true,
  PACKAGES_FOREIGN: true,
  ENV_MISSING: true,
  BUILD_MISSING: true,
  REGISTER_MISSING: true,
  REGISTER_MISMATCH: true,
  REGISTER_UNREADABLE: true,
  REGISTER_LOST: true,
  PORT_TAKEN: true,
  START_FAILED: true,
};

describe("a refusal", () => {
  it.each(Object.keys(REASONS) as Reason[])("puts %s into words", (reason) => {
    const text = refusal(reason, "/logs/fd.log");
    expect(text).not.toContain(reason);
    expect(text).not.toContain("undefined");
  });

  it("names the log file only when a start was tried", () => {
    expect(refusal("START_FAILED", "/logs/fd.log")).toContain("/logs/fd.log");
    expect(refusal("REGISTER_MISSING", "/logs/fd.log")).not.toContain("/logs/fd.log");
  });
});

it("names both causes when nothing can run: the folder is gone, or Node is", () => {
  expect(notFound).toContain("Programmordner");
  expect(notFound).toContain("Node");
});
