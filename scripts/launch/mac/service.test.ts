import { describe, expect, it } from "vitest";
import { macService } from "./service.mjs";

const TARGET = "gui/501/de.fuellhorn.fd-management";

/** `launchctl` as the trial of 2026-12-27 showed it. `stoppingFor`: polls after `bootout`. */
function launchd({
  registered = false,
  running = false,
  stoppingFor = 0,
  bootstrapFails = false,
} = {}) {
  const state = { registered, running };
  let left = Infinity;
  const calls: string[] = [];
  const run = async (command: string, args: readonly string[]) => {
    const verb = args.at(0);
    if (verb !== "list") {
      calls.push([command, ...args].join(" "));
    }
    switch (verb) {
      case "list": {
        if (left-- <= 0) state.registered = false;
        if (!state.registered) return { code: 113, stdout: "" };
        const pid = state.running ? '\t"PID" = 412;\n' : "";
        return { code: 0, stdout: `{\n\t"Label" = "x";\n${pid}\t"LastExitStatus" = 0;\n};\n` };
      }
      case "bootstrap":
        if (bootstrapFails) return { code: 5, stdout: "" };
        state.registered = true;
        return { code: 0, stdout: "" };
      case "kickstart":
        state.running = true;
        return { code: 0, stdout: "" };
      case "bootout":
        left = stoppingFor;
        return { code: 0, stdout: "" };
      default:
        throw new Error(`unexpected: ${verb}`);
    }
  };
  let slept = 0;
  const service = macService({
    run,
    uid: 501,
    definition: "/d.plist",
    sleep: async (ms: number) => {
      slept += ms;
    },
  });
  return { service, calls, state, slept: () => slept };
}

describe("the software as a macOS service", () => {
  it("runs only while launchd names a process", async () => {
    expect(await launchd().service.isRunning()).toBe(false);
    expect(await launchd({ registered: true }).service.isRunning()).toBe(false);
    expect(await launchd({ registered: true, running: true }).service.isRunning()).toBe(true);
  });

  it("is registered by the first click after a login, then started", async () => {
    const { service, calls } = launchd();
    await service.start();
    expect(calls).toEqual([
      "launchctl bootstrap gui/501 /d.plist",
      `launchctl kickstart ${TARGET}`,
    ]);
  });

  it("is started without registering it again, and without ending a running one", async () => {
    const { service, calls } = launchd({ registered: true });
    await service.start();
    expect(calls).toEqual([`launchctl kickstart ${TARGET}`]);
  });

  it("is ended first when it is restarted", async () => {
    const { service, calls } = launchd({ registered: true, running: true });
    await service.restart();
    expect(calls).toEqual([`launchctl kickstart -k ${TARGET}`]);
  });

  it("fails loudly when it cannot be registered", async () => {
    await expect(launchd({ bootstrapFails: true }).service.start()).rejects.toThrow("bootstrap");
  });

  it("is waited for until it is really gone", async () => {
    const { service, state } = launchd({ registered: true, running: true, stoppingFor: 6 });
    expect(await service.unregister()).toBe(true);
    expect(state.registered).toBe(false);
  });

  it("is not waited for longer than 15 seconds", async () => {
    const { service, slept } = launchd({ registered: true, running: true, stoppingFor: 1_000 });
    await expect(service.unregister()).rejects.toThrow("bootout");
    expect(slept()).toBe(15_000);
  });

  it("needs no unregistering when it never was registered", async () => {
    const { service, calls } = launchd();
    expect(await service.unregister()).toBe(false);
    expect(calls).toEqual([]);
  });
});
