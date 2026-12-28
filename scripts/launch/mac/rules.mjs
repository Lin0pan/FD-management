/** Where an installation is refused, and why, in the maintainer's English like `npm run setup`. */

import { existsSync } from "node:fs";
import { join } from "node:path";
import { LABEL } from "./bundle.mjs";
import { packagesProblem, registerFile, registerProblem, requiredNode } from "../preflight.mjs";

const REFUSED_FOLDERS = ["Desktop", "Documents", "Downloads", "Library/Mobile Documents"];

/** @param {string} root @param {string} home @returns {string | null} */
export function folderProblem(root, home) {
  const inside = REFUSED_FOLDERS.map((name) => join(home, name)).find(
    (folder) => root === folder || root.startsWith(`${folder}/`),
  );
  return inside === undefined
    ? null
    : `The project is in ${inside}, where macOS restricts background programs and iCloud may sync ` +
        `the register while it is in use. Move it, for example to ${join(home, "FD-Management")}.`;
}

/** @param {string} node @returns {string | null} */
export function nodeProblem(node) {
  return /\/(\.nvm|fnm|Cellar)\/|\/v?\d+\.\d+\.\d+\//.test(node)
    ? `Node is at ${node}, a path that changes with every version, and the icon would then stop ` +
        "working. Install it from https://nodejs.org (the .pkg) and run bash scripts/install-mac.sh, " +
        "which prefers that one, or name another with --node <path>."
    : null;
}

/**
 * The first reason not to install here, or `null`. Changes nothing, and needs no packages.
 *
 * @param {object} facts
 * @param {string} facts.root
 * @param {string} facts.home
 * @param {string} facts.node
 * @param {boolean} facts.nodeGiven Whether the maintainer named that Node.
 * @param {import("../preflight.mjs").Machine} facts.machine
 * @param {boolean} facts.running
 * @returns {Promise<string | null>}
 */
export async function installProblem({ root, home, node, nodeGiven, machine, running }) {
  if (machine.platform !== "darwin") {
    return "Only macOS is supported so far.";
  }
  const place = folderProblem(root, home) ?? (nodeGiven ? null : nodeProblem(node));
  if (place !== null) {
    return place;
  }
  if (machine.nodeVersion.split(".").at(0) !== requiredNode(root)) {
    return `Node ${requiredNode(root)} is needed, and ${node} is ${machine.nodeVersion}.`;
  }
  if (packagesProblem(root, machine) === "PACKAGES_FOREIGN") {
    return (
      "The packages in node_modules were installed on another system, for example in a Linux " +
      "sandbox that shares this folder. Use a separate copy of the project (git clone)."
    );
  }
  if (running) {
    return (
      "The software is running, and a build would replace files under it. End it first: log out, or " +
      `run launchctl bootout gui/$(id -u)/${LABEL}`
    );
  }
  const register = registerFile(root) ?? join(root, "data", "fd.db");
  const unfit = existsSync(register) ? await registerProblem(root, register) : null;
  if (unfit === "REGISTER_BUSY") {
    return `The register ${register} is in use by another program. End that first.`;
  }
  if (unfit !== null) {
    return (
      `The register ${register} is not from this version of the software. Bringing it along is an ` +
      "update, not an installation, and needs a backup first."
    );
  }
  return null;
}
