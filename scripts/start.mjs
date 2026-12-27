/**
 * `npm start`: runs `next start` as a child and starts it again when it asks to be restarted — which
 * is how a staged restore takes effect without anyone at the terminal. The rules for when to start it
 * again are `scripts/watchdog.mjs`'s, what is looked at before the first start is
 * `scripts/start-checks.mjs`'s; this file only spawns and logs.
 *
 * Spawns `process.execPath` with Next's own entry file rather than `npx`, so it needs no shell and
 * clears the Windows `.cmd` hurdle `scripts/setup.mjs` describes.
 */

import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { addressFrom, startProblem } from "./start-checks.mjs";
import { STOP_GRACE_MS, afterExit } from "./watchdog.mjs";

const nextBin = findNext();
// Next listens on every interface unless told otherwise, and with no login a local listener is the
// access control (ADR-003). First, so that an explicit `-H` on the command line still wins.
const args = ["start", "--hostname", "127.0.0.1", ...process.argv.slice(2)];

/** Instants of the recent crashes, oldest first. */
let crashes = [];
let stopping = false;
let child = null;

function log(message) {
  console.info(`[FD-Management] ${message}`);
}

function findNext() {
  try {
    return createRequire(import.meta.url).resolve("next/dist/bin/next");
  } catch {
    return null;
  }
}

function run() {
  child = spawn(process.execPath, [nextBin, ...args], {
    stdio: "inherit",
    env: { ...process.env, FD_SUPERVISED: "1" },
  });
  child.on("exit", onExit);
}

function onExit(code, signal) {
  child = null;
  const step = afterExit({ code, signal, stopping, now: Date.now(), crashes });
  const cause = signal ?? `Code ${code}`;
  switch (step.kind) {
    case "stop":
      process.exit(step.exitCode);
      break;
    case "giveUp":
      log(
        `Die Software ist ${step.crashes.length}-mal hintereinander abgestürzt (zuletzt ${cause}). ` +
          "Sie wird nicht erneut gestartet.",
      );
      process.exit(1);
      break;
    case "restart":
      crashes = step.crashes;
      if (step.delayMs === 0) {
        log("Neustart …");
        run();
      } else {
        log(`Abgestürzt (${cause}). Neustart in ${step.delayMs / 1000} Sekunden …`);
        setTimeout(run, step.delayMs);
      }
      break;
  }
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => {
    stopping = true;
    if (child === null) {
      process.exit(0);
    }
    child.kill(signal);
    // Whoever stops the watchdog stops only the watchdog: launchd leaves a hung Next running, and
    // that one would keep the port from the next start. The exit handler ends this process first.
    setTimeout(() => child?.kill("SIGKILL"), STOP_GRACE_MS);
  });
}

const problem = await startProblem({
  nextBin,
  folder: process.cwd(),
  address: addressFrom(process.argv.slice(2), process.env),
});
if (problem !== null) {
  log(problem);
  process.exit(1);
}
run();
