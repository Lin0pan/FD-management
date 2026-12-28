import { describe, expect, it } from "vitest";
import { ANSWER_LIMIT_MS, click } from "./launcher.mjs";
import type { Reason } from "./messages.mjs";

type Address = "ours" | "occupied" | "free";

/**
 * A machine whose clock moves only when the launcher sleeps. `answersAt` is when the software begins
 * to answer, counted from the click; `diesAt` when its process is gone.
 */
function machine({
  running = false,
  address = "free" as Address,
  answersAt = Infinity,
  diesAt = Infinity,
  problem = null as Reason | null,
  registerLost = false,
} = {}) {
  let now = 0;
  let alive = running;
  const did: string[] = [];
  const deps = {
    service: {
      isRunning: async () => alive && now < diesAt,
      start: async () => {
        did.push("start");
        alive = true;
      },
      restart: async () => {
        did.push("restart");
        alive = true;
      },
    },
    probe: async (): Promise<Address> => (alive && now >= answersAt ? "ours" : address),
    clock: {
      now: () => now,
      sleep: async (ms: number) => {
        now += ms;
      },
    },
    preflight: async () => {
      did.push("check");
      return problem;
    },
    isRegisterLost: () => registerLost,
    prepareLog: () => {
      did.push("log");
    },
    openBrowser: async () => {
      did.push("open");
    },
  };
  return { deps, did, elapsed: () => now };
}

describe("a click on the icon", () => {
  it("only opens the browser when the software already answers", async () => {
    const { deps, did } = machine({ running: true, address: "ours" });
    expect(await click(deps)).toEqual({ outcome: "opened" });
    expect(did).toEqual(["open"]);
  });

  it("opens the software even when it was started from a terminal", async () => {
    const { deps, did } = machine({ running: false, address: "ours" });
    expect(await click(deps)).toEqual({ outcome: "opened" });
    expect(did).toEqual(["open"]);
  });

  it("checks, starts and opens the browser once the software answers", async () => {
    const { deps, did } = machine({ answersAt: 2_000 });
    expect(await click(deps)).toEqual({ outcome: "opened" });
    expect(did).toEqual(["check", "log", "start", "open"]);
  });

  it("starts nothing when a check fails", async () => {
    const { deps, did } = machine({ problem: "REGISTER_MISSING" });
    expect(await click(deps)).toEqual({ outcome: "refused", reason: "REGISTER_MISSING" });
    expect(did).toEqual(["check"]);
  });

  it("neither starts nor opens anything while another program is in the way", async () => {
    const { deps, did } = machine({ address: "occupied" });
    expect(await click(deps)).toEqual({ outcome: "refused", reason: "PORT_TAKEN" });
    expect(did).toEqual([]);
  });

  it("waits for a software that is still starting, without checking or starting again", async () => {
    const { deps, did } = machine({ running: true, answersAt: 5_000 });
    expect(await click(deps)).toEqual({ outcome: "opened" });
    expect(did).toEqual(["open"]);
  });

  it("waits out the restart after a restore", async () => {
    const { deps, did } = machine({ running: true, answersAt: 14_000 });
    expect(await click(deps)).toEqual({ outcome: "opened" });
    expect(did).toEqual(["open"]);
  });

  it("offers a restart when a running software has not answered after 15 seconds", async () => {
    const { deps, did, elapsed } = machine({
      running: true,
      address: "occupied",
      answersAt: ANSWER_LIMIT_MS + 1_000,
    });
    expect(await click(deps)).toEqual({ outcome: "ask-restart" });
    expect(did).toEqual([]);
    expect(elapsed()).toBe(15_000);
  });

  it("names the log when a started software does not answer within 15 seconds", async () => {
    const { deps, did, elapsed } = machine();
    expect(await click(deps)).toEqual({ outcome: "refused", reason: "START_FAILED" });
    expect(did).toEqual(["check", "log", "start"]);
    expect(elapsed()).toBe(15_000);
  });

  it("says so at once when the software gives up while it is waited for", async () => {
    const { deps, elapsed } = machine({ diesAt: 6_000 });
    expect(await click(deps)).toEqual({ outcome: "refused", reason: "START_FAILED" });
    expect(elapsed()).toBeLessThan(7_000);
  });
});

describe("a running software whose register is gone", () => {
  it("is not opened, because nothing entered there could be kept", async () => {
    const { deps, did } = machine({ running: true, address: "ours", registerLost: true });
    expect(await click(deps)).toEqual({ outcome: "refused", reason: "REGISTER_LOST" });
    expect(did).toEqual([]);
  });
});

describe("„Neu starten“", () => {
  it("is refused like a start, or the software would begin an empty register", async () => {
    const { deps, did } = machine({ running: true, problem: "REGISTER_MISSING" });
    expect(await click(deps, { restart: true })).toEqual({
      outcome: "refused",
      reason: "REGISTER_MISSING",
    });
    expect(did).toEqual(["check"]);
  });

  it("restarts and opens the browser once the software answers", async () => {
    const { deps, did } = machine({ running: true, answersAt: 8_000 });
    expect(await click(deps, { restart: true })).toEqual({ outcome: "opened" });
    expect(did).toEqual(["check", "restart", "open"]);
  });

  it("names the log when the software still does not answer", async () => {
    const { deps } = machine({ running: true });
    expect(await click(deps, { restart: true })).toEqual({
      outcome: "refused",
      reason: "START_FAILED",
    });
  });
});
