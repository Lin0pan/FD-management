/**
 * What `scripts/start.mjs` looks at before its first start, so that what is in the way is named
 * rather than reported as three crashes: all the watchdog ever sees of a failed Next is exit code 1.
 */

import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { parseArgs } from "node:util";

/**
 * Where Next will listen, read the way Next reads it.
 *
 * @param {readonly string[]} args What follows `npm start --`.
 * @param {Readonly<Record<string, string | undefined>>} env
 * @returns {{ host: string, port: number }}
 */
export function addressFrom(args, env) {
  const { values } = parseArgs({
    args: [...args],
    options: { port: { type: "string", short: "p" }, hostname: { type: "string", short: "H" } },
    strict: false,
  });
  return {
    host: typeof values.hostname === "string" ? values.hostname : "127.0.0.1",
    port: Number(values.port ?? env.PORT ?? 3000),
  };
}

/** @param {{ host: string, port: number }} address @returns {Promise<boolean>} */
function isTaken({ host, port }) {
  return new Promise((settle) => {
    const attempt = createServer();
    // Anything but a taken port — a number that is none, a host that is not ours — is Next's to say.
    attempt.once("error", (error) => settle("code" in error && error.code === "EADDRINUSE"));
    try {
      attempt.listen(port, host, () => attempt.close(() => settle(false)));
    } catch {
      settle(false);
    }
  });
}

/**
 * The German sentence that says why the software cannot start, or `null`.
 *
 * @param {{ nextBin: string | null, folder: string, address: { host: string, port: number } }} start
 * @returns {Promise<string | null>}
 */
export async function startProblem({ nextBin, folder, address }) {
  if (nextBin === null) {
    return (
      "Die Software ist noch nicht installiert. Bitte zuerst ausführen: npm run setup und " +
      "danach npm run build"
    );
  }
  if (!existsSync(join(folder, ".next", "BUILD_ID"))) {
    return "Die Software ist noch nicht gebaut. Bitte zuerst ausführen: npm run build";
  }
  if (await isTaken(address)) {
    return (
      `Der Port ${address.port} ist schon belegt. Entweder läuft die Software bereits, oder ein ` +
      "anderes Programm benutzt ihn."
    );
  }
  return null;
}
