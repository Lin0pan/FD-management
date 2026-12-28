import { spawn } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer, type AddressInfo, type Server } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { addressFrom } from "./start-checks.mjs";
import { STOP_GRACE_MS } from "./watchdog.mjs";

/**
 * The real `scripts/start.mjs`, copied into a throwaway project whose „Next" is a few lines that
 * leave a line in `spawned` each time they run — so „was not started" can be asserted.
 */

const SCRIPTS = dirname(fileURLToPath(import.meta.url));
const projects: string[] = [];

afterAll(() => {
  for (const folder of projects) {
    // Only a failed test leaves one: the stand-ins that ignore SIGTERM would outlive the run.
    spawned(folder)
      .filter(isAlive)
      .forEach((pid) => process.kill(pid, "SIGKILL"));
    rmSync(folder, { recursive: true, force: true });
  }
});

function project({ next, built = true }: { next: string | null; built?: boolean }): string {
  const folder = mkdtempSync(join(tmpdir(), "fd-start-"));
  projects.push(folder);
  mkdirSync(join(folder, "scripts"));
  for (const file of ["start.mjs", "start-checks.mjs", "watchdog.mjs"]) {
    cpSync(join(SCRIPTS, file), join(folder, "scripts", file));
  }
  if (next !== null) {
    const bin = join(folder, "node_modules/next/dist/bin");
    mkdirSync(bin, { recursive: true });
    const record = `require("node:fs").appendFileSync("spawned", process.pid + "\\n");\n`;
    writeFileSync(join(bin, "next"), record + next);
  }
  if (built) {
    mkdirSync(join(folder, ".next"));
    writeFileSync(join(folder, ".next/BUILD_ID"), "synthetic");
  }
  return folder;
}

function spawned(folder: string): number[] {
  const file = join(folder, "spawned");
  return existsSync(file) ? readFileSync(file, "utf8").trim().split("\n").map(Number) : [];
}

function start(folder: string, args: string[] = [], env: Record<string, string> = {}) {
  const child = spawn(process.execPath, ["scripts/start.mjs", ...args], {
    cwd: folder,
    env: { PATH: process.env.PATH, ...env } as unknown as NodeJS.ProcessEnv,
  });
  let output = "";
  child.stdout.on("data", (chunk) => (output += String(chunk)));
  child.stderr.on("data", (chunk) => (output += String(chunk)));
  const ended = new Promise<{ code: number | null; output: string }>((settle) => {
    child.on("close", (code) => settle({ code, output }));
  });
  return { child, ended };
}

async function until(condition: () => boolean): Promise<void> {
  while (!condition()) {
    await new Promise((settle) => setTimeout(settle, 20));
  }
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** A port somebody holds on 127.0.0.1 until the returned server is closed. */
async function takenPort(): Promise<{ port: number; holder: Server }> {
  const holder = createServer();
  await new Promise<void>((settle) => holder.listen(0, "127.0.0.1", settle));
  return { port: (holder.address() as AddressInfo).port, holder };
}

async function freePort(): Promise<string> {
  const { port, holder } = await takenPort();
  await new Promise((settle) => holder.close(settle));
  return String(port);
}

describe.concurrent("a start from the terminal", () => {
  it("names the commands for installing and building when there are no packages", async () => {
    const folder = project({ next: null, built: false });
    const { code, output } = await start(folder).ended;
    expect(code).toBe(1);
    expect(output).toContain("noch nicht installiert");
    expect(output).toContain("npm run setup");
    expect(output).toContain("npm run build");
    expect(output).not.toContain("    at ");
  });

  it("names the command for building when there is no build", async () => {
    const folder = project({ next: "process.exit(0);", built: false });
    const { code, output } = await start(folder).ended;
    expect(code).toBe(1);
    expect(output).toContain("npm run build");
    expect(output).not.toContain("npm run setup");
    expect(spawned(folder)).toEqual([]);
  });

  it("names a taken port and ends without trying again", async () => {
    const folder = project({ next: "process.exit(0);" });
    const { port, holder } = await takenPort();
    const { code, output } = await start(folder, ["--port", String(port)]).ended;
    holder.close();
    expect(code).toBe(1);
    expect(output).toContain(`Port ${port}`);
    expect(output).not.toContain("abgestürzt");
    expect(spawned(folder)).toEqual([]);
  });

  it("does not check again when it is asked to restart", async () => {
    // The first run takes the build away, so a second check would refuse.
    const next = `
      const fs = require("node:fs");
      if (!fs.existsSync(".next/BUILD_ID")) process.exit(0);
      fs.rmSync(".next/BUILD_ID");
      process.exit(75);`;
    const folder = project({ next });
    const { code } = await start(folder, ["--port", await freePort()]).ended;
    expect(code).toBe(0);
    expect(spawned(folder)).toHaveLength(2);
  });
});

describe.concurrent("the watchdog, told to stop", () => {
  const running = `setInterval(() => {}, 1000);`;

  it("kills a server that does not react, and leaves none behind", async () => {
    const folder = project({ next: `process.on("SIGTERM", () => {});${running}` });
    const { child, ended } = start(folder, ["--port", await freePort()]);
    await until(() => spawned(folder).length === 1);
    await new Promise((settle) => setTimeout(settle, 200));
    const told = performance.now();
    child.kill("SIGTERM");
    await ended;
    const took = performance.now() - told;
    expect(took).toBeGreaterThanOrEqual(STOP_GRACE_MS - 50);
    expect(took).toBeLessThan(STOP_GRACE_MS + 3_000);
    expect(spawned(folder).filter(isAlive)).toEqual([]);
  }, 15_000);

  it("lets a server that needs a moment finish by itself", async () => {
    const slow = STOP_GRACE_MS / 2;
    const folder = project({
      next: `process.on("SIGTERM", () => setTimeout(() => process.exit(7), ${slow}));${running}`,
    });
    const { child, ended } = start(folder, ["--port", await freePort()]);
    await until(() => spawned(folder).length === 1);
    await new Promise((settle) => setTimeout(settle, 200));
    child.kill("SIGTERM");
    expect((await ended).code).toBe(7);
  }, 15_000);
});

describe("the address the software will listen on", () => {
  it("is this machine's port 3000 unless something else is asked for", () => {
    expect(addressFrom([], {})).toEqual({ host: "127.0.0.1", port: 3000 });
  });

  it("follows the arguments Next takes, and PORT behind them", () => {
    expect(addressFrom(["-p", "3100"], {}).port).toBe(3100);
    expect(addressFrom(["--port", "3100"], { PORT: "3200" }).port).toBe(3100);
    expect(addressFrom(["--port=3100"], {}).port).toBe(3100);
    expect(addressFrom([], { PORT: "3200" }).port).toBe(3200);
    expect(addressFrom(["-H", "0.0.0.0"], {}).host).toBe("0.0.0.0");
  });
});
