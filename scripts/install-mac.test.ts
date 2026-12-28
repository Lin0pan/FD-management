import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

/**
 * The real script in a throwaway project, on a `PATH` that holds nothing but the few tools it uses
 * and stand-ins for everything that would install, download or open something. Each stand-in notes
 * its call in `calls`.
 */

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "install-mac.sh");
const TOOLS = ["awk", "cat", "dirname", "grep", "mktemp", "rm", "tr"];

let folder: string;
let bin: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "fd install ü-"));
  bin = join(folder, "bin");
  mkdirSync(bin);
  mkdirSync(join(folder, "project/scripts"), { recursive: true });
  cpSync(SCRIPT, join(folder, "project/scripts/install-mac.sh"));
  writeFileSync(join(folder, "project/.nvmrc"), "26\n");
  for (const tool of TOOLS) {
    symlinkSync(
      execFileSync("/bin/sh", ["-c", `command -v ${tool}`], { encoding: "utf8" }).trim(),
      join(bin, tool),
    );
  }
  standIn("uname", "echo Darwin");
  standIn("npm", `case "$*" in "run $FAIL_NPM") exit 1;; esac`);
  standIn(
    "curl",
    `for last; do :; done
     case "$*" in
       *SHASUMS256.txt*) printf 'aaa  node-v26.15.1.tar.gz\\nbbb  node-v26.15.1.pkg\\n';;
       *) while [ "$1" != -o ]; do shift; done; echo pkg > "$2";;
     esac`,
  );
  standIn("shasum", `echo "\${CHECKSUM:-bbb}  $3"`);
  standIn(
    "pkgutil",
    `echo "1. Developer ID Installer: \${SIGNER:-Node.js Foundation (HX7739G8FX)}"; exit \${SIGNED:-0}`,
  );
  standIn(
    "open",
    `cp_node() { printf '%s' "$NEW_NODE" > "$FD_OFFICIAL_NODE"; }; cp_node; /bin/chmod +x "$FD_OFFICIAL_NODE"`,
  );
});

afterEach(() => rmSync(folder, { recursive: true, force: true }));

function script(name: string, body: string): string {
  return `#!/bin/sh\necho "${name} $*" >> "${folder}/calls"\n${body}\n`;
}

function standIn(name: string, body: string): void {
  writeFileSync(join(bin, name), script(name, body));
  chmodSync(join(bin, name), 0o755);
}

function nodeBody(version: string): string {
  return `case "$*" in *process.versions.node*) echo ${version};; *--check*) exit \${CHECK:-0};; esac`;
}

function install({
  answer = "",
  env = {},
  args = [] as string[],
}: { answer?: string; env?: Record<string, string>; args?: string[] } = {}) {
  const official = join(folder, "official");
  mkdirSync(official, { recursive: true });
  const { status, stdout, stderr } = spawnSync(
    "/bin/bash",
    [join(folder, "project/scripts/install-mac.sh"), ...args],
    {
      encoding: "utf8",
      input: answer,
      env: {
        PATH: bin,
        TMPDIR: folder,
        FD_OFFICIAL_NODE: join(official, "node"),
        NEW_NODE: script("node", nodeBody("26.15.1")),
        ...env,
      } as unknown as NodeJS.ProcessEnv,
    },
  );
  const log = join(folder, "calls");
  const calls = existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : [];
  const did = calls.filter((call) => !/^(uname|\S*node -p)/.test(call));
  return { status, output: stdout + stderr, did };
}

const STEPS = [
  "node scripts/launch/mac/install.mjs --check",
  "npm run setup",
  "npm run build",
  "node scripts/launch/mac/install.mjs",
];

describe("installing on a Mac that has Node", () => {
  beforeEach(() => standIn("node", nodeBody("26.3.0")));

  it("checks first, then installs, builds and sets up the icon", () => {
    const { status, did } = install();
    expect(did).toEqual(STEPS);
    expect(status).toBe(0);
  });

  it("installs nothing when the check refuses", () => {
    const { status, did } = install({ env: { CHECK: "1" } });
    expect(did).toEqual(STEPS.slice(0, 1));
    expect(status).toBe(1);
  });

  it("names the step that failed and ends there", () => {
    const { status, output, did } = install({ env: { FAIL_NPM: "build" } });
    expect(did).toEqual(STEPS.slice(0, 3));
    expect(output).toContain("npm run build");
    expect(output).toContain("run this command again");
    expect(status).toBe(1);
  });

  it("prefers the official Node to one of a version manager, or its own advice would lead nowhere", () => {
    const official = join(folder, "official/node");
    mkdirSync(join(folder, "official"));
    writeFileSync(official, script("official-node", nodeBody("26.15.1")));
    chmodSync(official, 0o755);
    const { status, did } = install();
    expect(did.at(0)).toBe("official-node scripts/launch/mac/install.mjs --check");
    expect(status).toBe(0);
  });

  it("uses the Node it is given, and passes it on", () => {
    const own = join(bin, "node");
    const { did } = install({ args: ["--node", own] });
    expect(did.at(0)).toBe(`node scripts/launch/mac/install.mjs --node ${own} --check`);
    expect(did.at(-1)).toBe(`node scripts/launch/mac/install.mjs --node ${own}`);
  });
});

describe("installing on a Mac without the right Node", () => {
  it("opens the official installer once it is agreed to, and goes on", () => {
    const { status, did } = install({ answer: "y\n" });
    expect(did.filter((call) => call.startsWith("open"))).toHaveLength(1);
    expect(did.slice(-4)).toEqual(STEPS);
    expect(status).toBe(0);
  });

  it("treats another major as missing", () => {
    standIn("node", nodeBody("24.9.0"));
    const { did } = install({ answer: "y\n" });
    expect(did.some((call) => call.startsWith("open"))).toBe(true);
    expect(did.slice(-4)).toEqual(STEPS);
  });

  it.each(["n\n", "\n", ""])("downloads nothing on the answer %j", (answer) => {
    const { status, output, did } = install({ answer });
    expect(did).toEqual([]);
    expect(output).toContain("26");
    expect(output).toContain("https://nodejs.org");
    expect(status).toBe(1);
  });

  it.each([
    ["a broken download", { CHECKSUM: "ccc" }],
    ["an unsigned file", { SIGNED: "1" }],
    ["a file somebody else signed", { SIGNER: "Somebody Else (ABC)" }],
  ])("does not open %s", (_, env) => {
    const { status, did } = install({ answer: "y\n", env });
    expect(did.filter((call) => /^(open|npm)/.test(call))).toEqual([]);
    expect(status).toBe(1);
  });

  it("stops when the installer was closed without installing", () => {
    standIn("open", "");
    const { status, output, did } = install({ answer: "y\n" });
    expect(did.filter((call) => call.startsWith("npm"))).toEqual([]);
    expect(output).toContain("run this command again");
    expect(status).toBe(1);
  });
});

it("installs nothing on another system", () => {
  standIn("uname", "echo Linux");
  const { status, output, did } = install();
  expect(did).toEqual([]);
  expect(output).toContain("macOS");
  expect(status).toBe(1);
});
