// @ts-check
/**
 * What a click on the icon does (US-53): decided from what the address answers and whether the
 * service runs. Everything that differs between systems comes in as an argument.
 */

export const ANSWER_LIMIT_MS = 15_000;
const POLL_MS = 500;

/**
 * @typedef {import("./messages.mjs").Reason} Reason
 *
 * @typedef {object} Service The software as the system runs it in the background.
 * @property {() => Promise<boolean>} isRunning
 * @property {() => Promise<void>} start Leaves a running one alone.
 * @property {() => Promise<void>} restart Ends a running one first, however stuck it is.
 *
 * @typedef {object} LauncherDeps
 * @property {Service} service
 * @property {() => Promise<"ours" | "occupied" | "free">} probe
 * @property {{ now: () => number, sleep: (ms: number) => Promise<void> }} clock
 * @property {() => Promise<Reason | null>} preflight
 * @property {() => boolean} isRegisterLost
 * @property {() => void} prepareLog
 * @property {() => Promise<void>} openBrowser
 *
 * @typedef {{ outcome: "opened" } | { outcome: "ask-restart" }
 *   | { outcome: "refused", reason: Reason }} Outcome
 */

/** @param {LauncherDeps} deps @returns {Promise<"answered" | "stopped" | "silent">} */
async function waitForAnswer({ service, probe, clock }) {
  const since = clock.now();
  for (;;) {
    if ((await probe()) === "ours") {
      return "answered";
    }
    if (!(await service.isRunning())) {
      return "stopped";
    }
    if (clock.now() - since >= ANSWER_LIMIT_MS) {
      return "silent";
    }
    await clock.sleep(POLL_MS);
  }
}

/** @param {LauncherDeps} deps @returns {Promise<Outcome>} */
async function open(deps) {
  if (deps.isRegisterLost()) {
    return { outcome: "refused", reason: "REGISTER_LOST" };
  }
  await deps.openBrowser();
  return { outcome: "opened" };
}

/** @param {LauncherDeps} deps @returns {Promise<Outcome>} */
async function openOnceStarted(deps) {
  return (await waitForAnswer(deps)) === "answered"
    ? open(deps)
    : { outcome: "refused", reason: "START_FAILED" };
}

/**
 * @param {LauncherDeps} deps
 * @param {{ restart?: boolean }} [options] `restart` once the user has chosen „Neu starten".
 * @returns {Promise<Outcome>}
 */
export async function click(deps, { restart = false } = {}) {
  if (restart) {
    // As before any start: Prisma makes an empty register where there is none.
    const problem = await deps.preflight();
    if (problem !== null) {
      return { outcome: "refused", reason: problem };
    }
    await deps.service.restart();
    return openOnceStarted(deps);
  }
  const address = await deps.probe();
  if (address === "ours") {
    return open(deps);
  }
  if (await deps.service.isRunning()) {
    const waited = await waitForAnswer(deps);
    if (waited === "answered") {
      return open(deps);
    }
    return waited === "silent"
      ? { outcome: "ask-restart" }
      : { outcome: "refused", reason: "START_FAILED" };
  }
  if (address === "occupied") {
    return { outcome: "refused", reason: "PORT_TAKEN" };
  }
  const problem = await deps.preflight();
  if (problem !== null) {
    return { outcome: "refused", reason: problem };
  }
  deps.prepareLog();
  await deps.service.start();
  return openOnceStarted(deps);
}
