/**
 * `npm run install:mac`: the icon and the service behind it, for the logged-in user (US-53).
 * `--check` only says whether an installation would be refused; `scripts/install-mac.sh` asks that
 * before it installs anything. `--node <path>` names the Node the icon is to use.
 */

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { projectRoot, PORT, serviceOfThisMac } from "../open.mjs";
import { prepareLog } from "../log.mjs";
import { preflight, thisMachine } from "../preflight.mjs";
import { probe } from "../probe.mjs";
import { refusal } from "../messages.mjs";
import { appletSource, filesFor, serviceDefinition } from "./bundle.mjs";
import { installProblem } from "./rules.mjs";

const { values } = parseArgs({
  options: { check: { type: "boolean", default: false }, node: { type: "string" } },
});
const root = realpathSync.native(projectRoot);
const node = values.node ?? process.execPath;
const files = filesFor(homedir());

/** @param {string} command @param {readonly string[]} args */
function call(command, args) {
  execFileSync(command, [...args], { stdio: ["ignore", "ignore", "inherit"] });
}

/** The sizes macOS asks for, each at one and two pixels a point. @param {string} work */
function icon(work) {
  const set = join(work, "horn.iconset");
  mkdirSync(set);
  for (const points of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) {
      const pixels = String(points * scale);
      const name = `icon_${points}x${points}${scale === 2 ? "@2x" : ""}.png`;
      const source = join(root, "scripts/launch/mac/icon.png");
      call("sips", ["-z", pixels, pixels, source, "--out", join(set, name)]);
    }
  }
  const icns = join(work, "horn.icns");
  call("iconutil", ["-c", "icns", set, "-o", icns]);
  return icns;
}

function buildApp() {
  const work = mkdtempSync(join(tmpdir(), "fd-icon-"));
  try {
    const source = join(work, "applet.applescript");
    writeFileSync(source, appletSource({ node, root }));
    // Built aside and put in place whole, so a failure leaves the icon that was there.
    const app = join(work, "FD-Management.app");
    call("osacompile", ["-o", app, source]);
    call("cp", [icon(work), join(app, "Contents/Resources/applet.icns")]);
    // Newer systems prefer a compiled picture over the one just replaced.
    rmSync(join(app, "Contents/Resources/Assets.car"), { force: true });
    // The new picture breaks the seal osacompile put on the app, and macOS calls that „damaged".
    call("codesign", ["--force", "--deep", "--sign", "-", app]);
    mkdirSync(dirname(files.app), { recursive: true });
    rmSync(files.app, { recursive: true, force: true });
    call("ditto", [app, files.app]);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

async function install() {
  const service = serviceOfThisMac();
  if (await service.unregister()) {
    console.log("Ended the software and removed its earlier registration.");
  }
  mkdirSync(dirname(files.definition), { recursive: true });
  writeFileSync(files.definition, serviceDefinition({ node, root, logFile: files.logFile }));
  call("plutil", ["-lint", files.definition]);
  prepareLog(files.logFile);
  buildApp();
  console.log(`\nCreated ${files.app}. Drag it from the Finder window into the Dock.`);
  call("open", ["-R", files.app]);
  const missing = await preflight(root, thisMachine());
  if (missing !== null) {
    console.log(
      `\nThe icon will not start the software yet. It will say:\n${refusal(missing, "")}`,
    );
  }
}

const isMac = process.platform === "darwin";
const machine =
  values.node === undefined
    ? thisMachine()
    : {
        ...thisMachine(),
        nodeVersion: execFileSync(node, ["-p", "process.versions.node"], {
          encoding: "utf8",
        }).trim(),
      };
const problem = await installProblem({
  root,
  home: homedir(),
  node,
  nodeGiven: values.node !== undefined,
  machine,
  // Only for `--check`, which a build follows: on its own, this command ends the software itself.
  // One started in a terminal counts as well.
  running:
    values.check &&
    isMac &&
    ((await serviceOfThisMac().isRunning()) || (await probe(PORT)) === "ours"),
});
if (problem !== null) {
  console.error(`Not installed. ${problem}`);
  process.exit(1);
}
if (!values.check) {
  await install();
}
process.exit(0);
