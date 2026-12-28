import { connect } from "node:net";

/** The restore screen's own question. It answers without opening the register, and names the start. */
export const STATUS_PATH = "/einstellungen/datensicherung/status";

/** @param {number} port @param {number} limitMs @returns {Promise<boolean>} */
function somebodyListens(port, limitMs) {
  return new Promise((settle) => {
    const socket = connect({ host: "127.0.0.1", port, timeout: limitMs });
    const answer = (/** @type {boolean} */ listens) => () => {
      socket.destroy();
      settle(listens);
    };
    socket.once("connect", answer(true));
    socket.once("timeout", answer(true));
    socket.once("error", answer(false));
  });
}

/**
 * Who has the software's address: the software, somebody else — a hung software among them, which
 * only the service can tell apart — or nobody.
 *
 * @param {number} port
 * @param {number} [limitMs]
 * @returns {Promise<"ours" | "occupied" | "free">}
 */
export async function probe(port, limitMs = 2_000) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}${STATUS_PATH}`, {
      signal: AbortSignal.timeout(limitMs),
    });
    const status = await response.json();
    if (typeof status?.bootId === "string") {
      return "ours";
    }
  } catch {
    // Nobody there, no answer in time, or an answer that is no JSON: the next question decides.
  }
  return (await somebodyListens(port, limitMs)) ? "occupied" : "free";
}
