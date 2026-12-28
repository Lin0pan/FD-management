/**
 * What `scripts/start.mjs` does when Next exits — the watchdog's rules without the spawning, so they
 * can be tested. Pure: the instant comes in, the crashes to remember go out.
 */

/** The code Next exits with to be started again; `src/infrastructure/process-control.ts` imports it. */
export const RESTART_EXIT_CODE = 75;
export const MAX_CRASHES = 3;
export const CRASH_WINDOW_MS = 60_000;
export const CRASH_PAUSE_MS = 2_000;
/** How long Next may take to end when told to stop. A hung one never reacts, and keeps the port. */
export const STOP_GRACE_MS = 3_000;

/**
 * @typedef {object} ChildExit
 * @property {number | null} code
 * @property {string | null} signal
 * @property {boolean} stopping Whether the watchdog itself was sent a stop signal.
 * @property {number} now Milliseconds since the epoch.
 * @property {readonly number[]} crashes Instants of the remembered crashes, oldest first.
 */

/**
 * @typedef {{ kind: "stop", exitCode: number }
 *   | { kind: "restart", delayMs: number, crashes: number[] }
 *   | { kind: "giveUp", crashes: number[] }} Step
 */

/**
 * @param {ChildExit} exit
 * @returns {Step}
 */
export function afterExit({ code, stopping, now, crashes }) {
  if (stopping) {
    return { kind: "stop", exitCode: code ?? 0 };
  }
  if (code === RESTART_EXIT_CODE) {
    return { kind: "restart", delayMs: 0, crashes: [...crashes] };
  }
  if (code === 0) {
    return { kind: "stop", exitCode: 0 };
  }
  const recent = [...crashes.filter((at) => now - at < CRASH_WINDOW_MS), now];
  return recent.length >= MAX_CRASHES
    ? { kind: "giveUp", crashes: recent }
    : { kind: "restart", delayMs: CRASH_PAUSE_MS, crashes: recent };
}
