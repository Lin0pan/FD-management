/**
 * What the installer writes on a Mac: where the files go, the service definition and the applet's
 * source. Texts only, so they can be tested without one.
 */

import { join } from "node:path";
import { askRestart, buttons, notFound } from "../messages.mjs";

export const LABEL = "de.fuellhorn.fd-management";

/**
 * The definition is deliberately not in `Library/LaunchAgents`: launchd would load it at login, and
 * macOS would list it as a background item somebody can switch off (ADR-028).
 *
 * @param {string} home
 */
export function filesFor(home) {
  return {
    definition: join(home, "Library/Application Support/FD-Management", `${LABEL}.plist`),
    logFile: join(home, "Library/Logs/FD-Management/fd-management.log"),
    app: join(home, "Applications/FD-Management.app"),
  };
}

/** @param {string} text */
function xml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** @param {string} text */
function appleScript(text) {
  const escaped = text.replaceAll("\\", "\\\\").replaceAll('"', '\\"').replaceAll("\n", "\\n");
  return `"${escaped}"`;
}

/** @param {{ node: string, root: string, logFile: string }} installation */
export function serviceDefinition({ node, root, logFile }) {
  const script = join(root, "scripts/start.mjs");
  // No RunAtLoad: only a click starts it. No KeepAlive: starting again is the watchdog's to decide.
  // ExitTimeOut is longer than the watchdog's STOP_GRACE_MS, which has to run out first.
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array><string>${xml(node)}</string><string>${xml(script)}</string></array>
  <key>WorkingDirectory</key><string>${xml(root)}</string>
  <key>ExitTimeOut</key><integer>10</integer>
  <key>StandardOutPath</key><string>${xml(logFile)}</string>
  <key>StandardErrorPath</key><string>${xml(logFile)}</string>
</dict>
</plist>
`;
}

/**
 * The icon: it asks `open.mjs` what to do and shows what it says. The first line of the answer is
 * the outcome, the rest the text for the dialog.
 *
 * @param {{ node: string, root: string }} installation
 */
export function appletSource({ node, root }) {
  return `property nodePath : ${appleScript(node)}
property openScript : ${appleScript(join(root, "scripts/launch/open.mjs"))}

on run
	set launcherReply to my askLauncher("")
	if launcherReply starts with "ask-restart" then
		activate
		-- The cancel button ends the applet here.
		display dialog ${appleScript(askRestart)} with title "FD-Management" buttons {${appleScript(buttons.cancel)}, ${appleScript(buttons.restart)}} default button 2 cancel button 1 with icon caution
		set launcherReply to my askLauncher(" --restart")
	end if
	if launcherReply starts with "opened" then return
	activate
	display dialog my dialogText(launcherReply) with title "FD-Management" buttons {${appleScript(buttons.close)}} default button 1 with icon stop
end run

on askLauncher(launcherFlag)
	try
		return do shell script quoted form of nodePath & " " & quoted form of openScript & launcherFlag without altering line endings
	on error
		return "refused" & linefeed & ${appleScript(notFound)}
	end try
end askLauncher

on dialogText(launcherReply)
	return text ((offset of linefeed in launcherReply) + 1) thru -1 of launcherReply
end dialogText
`;
}
