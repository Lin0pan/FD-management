import { describe, expect, it } from "vitest";
import { CRASH_PAUSE_MS, CRASH_WINDOW_MS, RESTART_EXIT_CODE, afterExit } from "./watchdog.mjs";

const NOW = 1_000_000_000;
const exit = { code: null, signal: null, stopping: false, now: NOW, crashes: [] as number[] };

describe("the watchdog", () => {
  it("restarts at once when asked to", () => {
    expect(afterExit({ ...exit, code: RESTART_EXIT_CODE })).toEqual({
      kind: "restart",
      delayMs: 0,
      crashes: [],
    });
  });

  it("does not count a restart it was asked for as a crash", () => {
    const crashes = [NOW - 1_000, NOW - 500];
    expect(afterExit({ ...exit, code: RESTART_EXIT_CODE, crashes })).toMatchObject({
      kind: "restart",
      crashes,
    });
  });

  it("stops for good on a clean exit", () => {
    expect(afterExit({ ...exit, code: 0 })).toEqual({ kind: "stop", exitCode: 0 });
  });

  it("stops for good when it was sent a stop signal, whatever the child exited with", () => {
    expect(afterExit({ ...exit, stopping: true, code: RESTART_EXIT_CODE })).toEqual({
      kind: "stop",
      exitCode: RESTART_EXIT_CODE,
    });
    expect(afterExit({ ...exit, stopping: true, signal: "SIGTERM" })).toEqual({
      kind: "stop",
      exitCode: 0,
    });
  });

  it("restarts a crash after a pause and remembers it", () => {
    expect(afterExit({ ...exit, code: 1 })).toEqual({
      kind: "restart",
      delayMs: CRASH_PAUSE_MS,
      crashes: [NOW],
    });
  });

  it("counts a child killed by a signal it did not send as a crash", () => {
    expect(afterExit({ ...exit, signal: "SIGKILL" })).toMatchObject({
      kind: "restart",
      delayMs: CRASH_PAUSE_MS,
    });
  });

  it("gives up after three crashes within a minute", () => {
    const crashes = [NOW - CRASH_WINDOW_MS + 1, NOW - 1_000];
    expect(afterExit({ ...exit, code: 1, crashes })).toEqual({
      kind: "giveUp",
      crashes: [...crashes, NOW],
    });
  });

  it("forgets crashes older than a minute", () => {
    const crashes = [NOW - CRASH_WINDOW_MS, NOW - 1_000];
    expect(afterExit({ ...exit, code: 1, crashes })).toEqual({
      kind: "restart",
      delayMs: CRASH_PAUSE_MS,
      crashes: [NOW - 1_000, NOW],
    });
  });
});
