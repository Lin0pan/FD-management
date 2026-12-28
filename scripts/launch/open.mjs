// @ts-check
/**
 * What the icon calls (US-53): `node scripts/launch/open.mjs [--restart]`. The first line it prints
 * is the outcome — `opened`, `refused` or `ask-restart` — and the rest the text to show.
 */

import { execFile } from "node:child_process";
import { appendFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { click } from "./launcher.mjs";
import { prepareLog } from "./log.mjs";
import { filesFor } from "./mac/bundle.mjs";
import { macService } from "./mac/service.mjs";
import { refusal } from "./messages.mjs";
import { isRegisterLost, preflight, thisMachine } from "./preflight.mjs";
import { probe } from "./probe.mjs";

export const PORT = 3000;
/**
 * Not `localhost`: that may lead to `::1`, where another program can listen on the same port.
 *
 * @param {number} port
 */
export const address = (port) => `http://127.0.0.1:${port}`;
export const projectRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

/**
 * @param {string} command @param {readonly string[]} args
 * @returns {Promise<{ code: number, stdout: string }>}
 */
export function run(command, args) {
  return new Promise((settle) => {
    execFile(command, [...args], (error, stdout) => {
      settle({ code: typeof error?.code === "number" ? error.code : error ? 1 : 0, stdout });
    });
  });
}

export function serviceOfThisMac() {
  const { definition } = filesFor(homedir());
  return macService({ run, uid: process.getuid?.() ?? 0, definition, sleep });
}

/**
 * @param {object} system
 * @param {import("./launcher.mjs").Service} system.service
 * @param {() => Promise<void>} system.openBrowser
 * @param {string} system.root
 * @param {string} system.logFile
 * @param {number} system.port
 * @param {boolean} system.restart
 * @returns {Promise<string>}
 */
export async function answerClick({ service, openBrowser, root, logFile, port, restart }) {
  try {
    const result = await click(
      {
        service,
        openBrowser,
        probe: () => probe(port),
        clock: { now: () => performance.now(), sleep },
        preflight: () => preflight(root, thisMachine()),
        isRegisterLost: () => isRegisterLost(root),
        prepareLog: () => prepareLog(logFile),
      },
      { restart },
    );
    return result.outcome === "refused"
      ? `refused\n${refusal(result.reason, logFile)}`
      : result.outcome;
  } catch (error) {
    prepareLog(logFile);
    appendFileSync(logFile, `[FD-Management] ${String(error)}\n`);
    return `refused\n${refusal("START_FAILED", logFile)}`;
  }
}

if (import.meta.main) {
  const answer = await answerClick({
    service: serviceOfThisMac(),
    openBrowser: async () => void (await run("open", [address(PORT)])),
    root: projectRoot,
    logFile: filesFor(homedir()).logFile,
    port: PORT,
    restart: process.argv.includes("--restart"),
  });
  process.stdout.write(answer, () => process.exit(0));
}
