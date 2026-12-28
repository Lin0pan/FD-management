# ADR-028 — Run the software through launchd and start it only on a click

- **Status:** Accepted
- **Date:** 2026-12-27
- **Deciders:** DF's developer, in the exploration of US-53 and after a trial on macOS 15.7.3

## Context

DF have no IT staff and start the software themselves, on a Mac that is shut down now and then
([chapter 7](../07-deployment-view.md)). `npm start` needs a Terminal window that must stay open. It
looks strange to people who do not know it, and closing it by accident stops the software in the
middle of a distribution. Something other than a window therefore has to own the running process.

The Mac is a staff member's own, so what runs on it unasked is not ours to decide lightly. And with
[ADR-026](026-back-up-by-download-and-restore-by-a-checked-swap-at-the-next-start.md) there already
is a watchdog, which decides when the server is started again.

## Considered options

- **launchd runs the watchdog, registered and started by a click on a Dock icon** — chosen.
- **A LaunchAgent that starts at login** — rejected. The server would also run whenever the owner
  uses the Mac privately, and DF are content to click. A definition in `~/Library/LaunchAgents` is
  also loaded at login and listed among the background items in System Settings, where switching it
  off would break the icon for a reason nobody at DF could find.
- **The icon starts the server itself with `nohup … &`** — rejected. Running once however often it is
  clicked, being found again to be stopped, and writing to a file would all have to be built.
- **A Terminal window or a `.command` file** — rejected: it is the problem.
- **An Electron or other desktop shell** — rejected: a second runtime to maintain, for an application
  whose window is the browser.
- **Installing, building or migrating at the start** — rejected. A start has to be quick, work offline
  and be the same every time, and a migration without a backup risks the register.

## Decision

A click on the Dock icon registers a launchd service from a definition outside `LaunchAgents`, if it
is not registered yet, and starts it; the service runs `scripts/start.mjs` until logout or shutdown.
Before a start and before a restart the launcher checks what the software needs, reports in German
what is missing, and never installs, builds or migrates.

## Consequences

- **DF need one icon**, whatever state the software is in: a click starts it, opens it, or offers
  „Neu starten" if it hangs.
- **Nothing runs until somebody clicks**, and nothing ends it but logout, shutdown or a command. There
  is deliberately no way to quit from the icon.
- **The watchdog stays the only one to start the server again.** The definition has no `KeepAlive`,
  so its giving up after three crashes holds until the next click.
- **The watchdog has to end a hung server itself.** launchd ends the watchdog only; the trial left the
  server alive and on its port. It is killed 3 s after the stop signal.
- **An update stays manual work** — backup, build, migrations, restart — because the start refuses a
  register that does not fit instead of migrating it ([chapter 11](../11-risks-and-technical-debt.md)).
- **CI cannot prove the macOS part.** It runs on Ubuntu, so launchd, the applet and the Dock are
  checked by hand on a Mac. Everything that decides something is plain Node and unit-tested.
- Windows and Linux would each bring their own service and icon and share the rest. Neither is built,
  because DF have neither.
- Revisit if DF want the software up without a click, which is one key in the definition, or if a
  macOS release changes `launchctl`.

## More information

- [Chapter 7 — deployment view](../07-deployment-view.md); `scripts/launch/`, `scripts/start.mjs`,
  `scripts/install-mac.sh`
- `openspec/specs/software-start/`; the change `us-53-start-from-the-dock` holds the smaller decisions
- [ADR-003](003-ship-without-login-and-bind-the-application-to-localhost.md) — why the server has to
  listen on this machine only, all the more when it runs unseen
