/**
 * The software as launchd runs it. Every fact about `launchctl` lives here; what it does and does
 * not do was tried on macOS 15.7.3 (ADR-028).
 */

import { LABEL } from "./bundle.mjs";

const GONE_LIMIT_MS = 15_000;
const POLL_MS = 500;

/**
 * @param {object} deps
 * @param {(command: string, args: readonly string[]) => Promise<{ code: number, stdout: string }>} deps.run
 * @param {number} deps.uid
 * @param {string} deps.definition
 * @param {(ms: number) => Promise<void>} deps.sleep
 */
export function macService({ run, uid, definition, sleep }) {
  const domain = `gui/${uid}`;
  const target = `${domain}/${LABEL}`;

  /** `list`, because Apple declares the output of `print` unfit for parsing. */
  const listed = () => run("launchctl", ["list", LABEL]);
  const isRegistered = async () => (await listed()).code === 0;

  /** @param {...string} args */
  async function launchctl(...args) {
    const { code } = await run("launchctl", args);
    if (code !== 0) {
      throw new Error(`launchctl ${args.join(" ")} failed with code ${code}`);
    }
  }

  async function register() {
    if (await isRegistered()) {
      return;
    }
    const { code } = await run("launchctl", ["bootstrap", domain, definition]);
    // Two clicks at once both get here, and the second is refused for being late.
    if (code !== 0 && !(await isRegistered())) {
      throw new Error(`launchctl bootstrap failed with code ${code}`);
    }
  }

  return {
    isRunning: async () => /"PID" = \d+;/.test((await listed()).stdout),

    start: async () => {
      await register();
      await launchctl("kickstart", target);
    },

    restart: async () => {
      await register();
      await launchctl("kickstart", "-k", target);
    },

    /** Ends and forgets the service; `false` when there was none. `bootout` returns too early. */
    unregister: async () => {
      if (!(await isRegistered())) {
        return false;
      }
      await run("launchctl", ["bootout", target]);
      for (let waited = 0; await isRegistered(); waited += POLL_MS) {
        if (waited >= GONE_LIMIT_MS) {
          throw new Error("launchctl bootout did not end the software");
        }
        await sleep(POLL_MS);
      }
      return true;
    },
  };
}
