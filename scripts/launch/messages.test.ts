import { describe, expect, it } from "vitest";
import { refusal } from "./messages.mjs";

const REASONS = [
  "NODE_VERSION",
  "PACKAGES_MISSING",
  "PACKAGES_FOREIGN",
  "ENV_MISSING",
  "BUILD_MISSING",
  "REGISTER_MISSING",
  "REGISTER_MISMATCH",
  "REGISTER_UNREADABLE",
  "REGISTER_LOST",
  "PORT_TAKEN",
  "START_FAILED",
];

describe("a refusal", () => {
  it.each(REASONS)("puts %s into words", (reason) => {
    expect(refusal(reason, "/logs/fd.log")).not.toContain(reason);
  });

  it("names the log file only when a start was tried", () => {
    expect(refusal("START_FAILED", "/logs/fd.log")).toContain("/logs/fd.log");
    expect(refusal("REGISTER_MISSING", "/logs/fd.log")).not.toContain("/logs/fd.log");
  });
});
