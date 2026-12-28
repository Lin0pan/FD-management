import { describe, expect, it } from "vitest";
import { appletSource, filesFor, serviceDefinition } from "./bundle.mjs";

const ODD = `/Users/df/Füll "horn" & Söhne`;

describe("the service definition", () => {
  const definition = serviceDefinition({
    node: "/usr/local/bin/node",
    root: ODD,
    logFile: "/Users/df/Library/Logs/FD-Management/fd-management.log",
  });

  it("runs the watchdog from the project folder, where .env and the backups are found", () => {
    expect(definition).toContain(
      "<key>WorkingDirectory</key><string>/Users/df/Füll &quot;horn&quot; &amp; Söhne</string>",
    );
    expect(definition).toContain(
      "<string>/usr/local/bin/node</string><string>/Users/df/Füll &quot;horn&quot; &amp; Söhne/scripts/start.mjs</string>",
    );
  });

  it("writes what the software reports to the log", () => {
    const log = "<string>/Users/df/Library/Logs/FD-Management/fd-management.log</string>";
    expect(definition).toContain(`<key>StandardOutPath</key>${log}`);
    expect(definition).toContain(`<key>StandardErrorPath</key>${log}`);
  });

  it("leaves the watchdog time to end a hung server", () => {
    expect(definition).toContain("<key>ExitTimeOut</key><integer>10</integer>");
  });

  it("neither starts at login nor competes with the watchdog", () => {
    expect(definition).not.toContain("RunAtLoad");
    expect(definition).not.toContain("KeepAlive");
  });

  it("lies where launchd does not look at login", () => {
    expect(filesFor("/Users/df").definition).not.toContain("LaunchAgents");
  });
});

describe("the applet", () => {
  it("quotes the project folder as AppleScript does", () => {
    const source = appletSource({ node: "/usr/local/bin/node", root: `${ODD}\\x` });
    expect(source).toContain(`"/Users/df/Füll \\"horn\\" & Söhne\\\\x/scripts/launch/open.mjs"`);
  });

  it("names nothing with a single word, which AppleScript may have reserved", () => {
    // `ask` was one, and only `osacompile` on a Mac says so.
    const source = appletSource({ node: "/usr/local/bin/node", root: "/Users/df/FD-Management" });
    const names = [...source.matchAll(/^\s*(?:property|on|set) (\w+)(?: :|\(| to )/gm)].map(
      (match) => match.at(1) ?? "",
    );
    expect(names.length).toBeGreaterThan(3);
    expect(names.filter((name) => !/[a-z][A-Z]/.test(name))).toEqual([]);
  });
});
