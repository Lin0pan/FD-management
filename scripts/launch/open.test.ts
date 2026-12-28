import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { address, answerClick } from "./open.mjs";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "fd open ü-"));
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((settle) => server.listen(0, "127.0.0.1", settle));
  const { port } = server.address() as AddressInfo;
  await new Promise((settle) => server.close(settle));
  return port;
}

it("reports a system command that fails as a failed start, and puts the cause in the log", async () => {
  const logFile = join(root, "logs/fd.log");
  const fails = () => Promise.reject(new Error("launchctl: synthetic failure"));
  const answer = await answerClick({
    service: { isRunning: fails, start: fails, restart: fails },
    openBrowser: () => Promise.resolve(),
    root,
    logFile,
    port: await freePort(),
    restart: false,
  });
  expect(answer.split("\n").at(0)).toBe("refused");
  expect(answer).toContain(logFile);
  expect(readFileSync(logFile, "utf8")).toContain("synthetic failure");
});

it("opens the very address it asked, since localhost may lead to another program", () => {
  expect(address(3000)).toBe("http://127.0.0.1:3000");
});
