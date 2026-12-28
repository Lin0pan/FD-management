// @ts-check
/**
 * What the software needs before a start, looked at without changing what is saved (US-53). The answers
 * are codes; `messages.mjs` puts them into words.
 *
 * Plain Node throughout: this has to work where the packages are missing.
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { parseEnv } from "node:util";

/**
 * @typedef {"NODE_VERSION" | "PACKAGES_MISSING" | "PACKAGES_FOREIGN" | "ENV_MISSING"
 *   | "BUILD_MISSING" | "REGISTER_MISSING" | "REGISTER_MISMATCH" | "REGISTER_UNREADABLE"} Problem
 * @typedef {{ nodeVersion: string, platform: string, arch: string }} Machine
 */

/** @returns {Machine} */
export function thisMachine() {
  return { nodeVersion: process.versions.node, platform: process.platform, arch: process.arch };
}

/** @param {string} root @returns {string} The Node major the software is tested on. */
export function requiredNode(root) {
  return readFileSync(join(root, ".nvmrc"), "utf8").trim();
}

/**
 * npm installs only the compiler of the machine it runs on, so its name says where that was.
 *
 * @param {string} root @param {Machine} machine
 * @returns {"PACKAGES_MISSING" | "PACKAGES_FOREIGN" | null}
 */
export function packagesProblem(root, { platform, arch }) {
  const scope = join(root, "node_modules", "@next");
  const compilers = existsSync(scope)
    ? readdirSync(scope).filter((name) => name.startsWith("swc-"))
    : [];
  if (compilers.some((name) => name.startsWith(`swc-${platform}-${arch}`))) {
    return null;
  }
  return compilers.length > 0 ? "PACKAGES_FOREIGN" : "PACKAGES_MISSING";
}

/**
 * The register `.env` names, resolved as `databaseFileFromUrl` does in the application.
 *
 * @param {string} root @returns {string | null} `null` when `.env` is missing or names none.
 */
export function registerFile(root) {
  const env = join(root, ".env");
  const url = existsSync(env) ? parseEnv(readFileSync(env, "utf8")).DATABASE_URL : undefined;
  if (!url) {
    return null;
  }
  const path = url.replace(/^file:/, "").replace(/\?.*$/, "");
  return isAbsolute(path) ? path : resolve(root, "prisma", path);
}

const BUSY_LIMIT_MS = 1_000;
const SQLITE_BUSY = 5;

/** @param {unknown} error */
function isBusy(error) {
  const code = error instanceof Error && "errcode" in error ? Number(error.errcode) : 0;
  // The lower byte is the error itself, the rest its variety.
  return (code & 0xff) === SQLITE_BUSY;
}

/** SQLite makes an empty file where none is, so an empty one is a missing one too. @param {string} file */
function isMissing(file) {
  return (statSync(file, { throwIfNoEntry: false })?.size ?? 0) === 0;
}

/**
 * Whether the register has exactly the migrations the software brings. By name: the checksum a
 * restore also compares guards against foreign files, and this one is the software's own.
 *
 * Opened for writing although it only reads: after a power cut in the middle of a save, SQLite
 * repairs the register on opening it, and refuses to read it until somebody has. Never call this
 * for a file that does not exist, or SQLite makes one.
 *
 * @param {string} root @param {string} file
 * @returns {Promise<"REGISTER_MISMATCH" | "REGISTER_UNREADABLE" | "REGISTER_BUSY" | null>}
 */
export async function registerProblem(root, file) {
  const brought = readdirSync(join(root, "prisma", "migrations"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  // Imported here, after the version check: an old Node has no `node:sqlite` to import.
  const { DatabaseSync } = await import("node:sqlite");
  let applied;
  try {
    const database = new DatabaseSync(file, { timeout: BUSY_LIMIT_MS });
    try {
      applied = database
        .prepare(
          "SELECT migration_name AS name, finished_at IS NOT NULL AS finished " +
            "FROM _prisma_migrations WHERE rolled_back_at IS NULL",
        )
        .all();
    } finally {
      database.close();
    }
  } catch (error) {
    return isBusy(error) ? "REGISTER_BUSY" : "REGISTER_UNREADABLE";
  }
  const finished = new Set(applied.filter((row) => row.finished === 1).map((row) => row.name));
  const fits =
    finished.size === applied.length &&
    finished.size === brought.length &&
    brought.every((name) => finished.has(name));
  return fits ? null : "REGISTER_MISMATCH";
}

/**
 * The first thing in the way of a start, or `null`.
 *
 * @param {string} root @param {Machine} machine @returns {Promise<Problem | null>}
 */
export async function preflight(root, machine) {
  if (machine.nodeVersion.split(".").at(0) !== requiredNode(root)) {
    return "NODE_VERSION";
  }
  const packages = packagesProblem(root, machine);
  if (packages !== null) {
    return packages;
  }
  const register = registerFile(root);
  if (register === null) {
    return "ENV_MISSING";
  }
  if (!existsSync(join(root, ".next", "BUILD_ID"))) {
    return "BUILD_MISSING";
  }
  if (isMissing(register)) {
    // A waiting restore becomes the register during the start (ADR-026).
    return existsSync(`${register}.restore-staged`) ? null : "REGISTER_MISSING";
  }
  const problem = await registerProblem(root, register);
  // Locked by a hung software, most likely: ending that is what „Neu starten" is for.
  return problem === "REGISTER_BUSY" ? null : problem;
}

/**
 * Whether a running software has lost its register. Not {@link registerProblem}: that opens the
 * file, and one busy for a moment must not lock DF out in the middle of a distribution.
 *
 * @param {string} root @returns {boolean}
 */
export function isRegisterLost(root) {
  const file = registerFile(root);
  return file !== null && isMissing(file);
}
