# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- `scripts/start.mjs` is already a watchdog around `next start`: it restarts after a restore (exit 75) and after a crash, and gives up after three crashes in a minute. Its rules are pure and tested
  in `scripts/watchdog.mjs`. Its messages are German and stand in the script.
- `GET /einstellungen/datensicherung/status` answers `{ bootId, staged, failure }` without opening
  the database.
- A second `npm start` today fails three times on the occupied port and gives up.
- DF use one MacBook (ADR-012). CI runs on Ubuntu only, and development happens in a Linux sandbox,
  so nothing that touches launchd or the Dock can be proved there.

**Assumptions**, stated to the developer in explore and not contradicted:

- **A.** DF share one macOS account. With several, the command is run once in each.
- **B.** Node on DF's Mac comes from the nodejs.org installer, so its path survives updates. The
  installation sees to that itself (D16).

The developer runs the application in a Linux sandbox that shares its project folder with the Mac.
The packages in that folder are Linux builds, the database engine among them.

## Goals / Non-Goals

**Goals:** everything that can be decided without macOS is plain Node, tested on Linux; the
macOS part is thin enough to be checked by hand; a Windows or Linux version replaces only that part.

**Non-Goals:** a general service manager, or an abstraction for systems nobody uses yet.

## Decisions

**D1 — launchd runs the server, and the click asks launchd to.** _Instead of_ `nohup … &` from the
icon, which would leave us to build what launchd has: one instance however often it is clicked, a
process to find again and stop, output sent to a file. launchd does not restart anything (`KeepAlive`
stays off): that is the watchdog's job, and two supervisors would undo its giving up. To be recorded
as an ADR.

**D2 — Nothing is registered at login.** The service definition lies in
`~/Library/Application Support/FD-Management/`, not in `~/Library/LaunchAgents`, and has no
`RunAtLoad`. The first click after a login registers it (`launchctl bootstrap`), then starts it
(`kickstart`). _Instead of_ a LaunchAgent that is loaded but idle: that one appears among the
background items in System Settings, where someone can switch it off, and the icon would then fail for
a reason nobody at DF could find. Tried on 2026-12-27 on macOS 15.7.3: no entry in that list, and nothing registered or running after a restart of the Mac.

**D3 — Three parts, split by what can be tested.**

| Part                                                           | Holds                                                                          | Tested                                               |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------- |
| `scripts/launch/launcher.mjs`, `preflight.mjs`, `messages.mjs` | What to do in which state, the checks, the German texts                        | Vitest, on Linux                                     |
| `scripts/launch/open.mjs`                                      | The entry point the icon calls: wires the above to HTTP, files and the service | A failing system command in Vitest, the rest by hand |
| `scripts/launch/mac/`                                          | `launchctl` calls, the service definition, the applet, the installer           | Text and path rules in Vitest, the rest by hand      |

The launcher takes the service (`isRunning`, `start`, `restart`), the probe and the clock as
arguments, so its tests use fakes. Another system brings its own service and icon.

**D4 — The icon is an AppleScript applet, compiled on the Mac by the installer.** `osacompile` ships
with macOS, the result carries the horn icon and can show native dialogs. Compiled locally, it has no
quarantine mark, so Gatekeeper does not block it. The picture is `scripts/launch/mac/icon.png`,
rendered at 1024 pixels from the horn's SVG with the margin macOS icons have: `apple-icon.png` has
180 pixels and would be blurred. Replacing it breaks the app's seal, so the app is signed again,
locally and without a certificate. _Instead of_ a downloaded app, which would need
signing, and a `.command` file, which opens a Terminal window.

**D5 — The applet shows dialogs, Node decides.** The applet runs `open.mjs` and reads its output: the
first line is `opened`, `refused` or `ask-restart`, the rest is the text to show. On „Neu starten" it
calls `open.mjs --restart`. The one text the applet carries itself is for Node failing to run at all.
_Instead of_ dialogs raised by Node through `osascript`, which can open behind other windows.

**D6 — What a click does is decided from two facts:** what the address answers, and whether launchd
says the service runs.

| Address             | Service     | Action                                                                    |
| ------------------- | ----------- | ------------------------------------------------------------------------- |
| Ours                | either      | Open the browser                                                          |
| Not ours, or silent | running     | Wait up to 15 s; then open, or `ask-restart`                              |
| Occupied            | not running | `refused`: another program is in the way                                  |
| Free                | not running | Checks, start, wait up to 15 s; then open, or `refused` with the log file |

„Ours" means the status route answers JSON with a `bootId`; a bare 200 could be any program. No new
route is needed. „Running" is read from the `PID` in `launchctl list <label>`, _instead of_
`launchctl print`, whose output Apple declares unfit for parsing. If the service stops while the
launcher waits, it reports at once rather than after 15 s.

**D7 — The checks**, in this order, the first failure being the one reported: Node's major is the one
in `.nvmrc`; the packages are there and built for this system; `.env` exists; `.next/BUILD_ID` exists; the register exists; its migrations are exactly
those in `prisma/migrations`, all finished. A register that cannot be read at all has a message of its own. They run before a start and before „Neu starten", never when the software already answers. A missing register is accepted while a restore is staged beside it, because the start
then puts one there (ADR-026).

Whether the packages fit is read from the names under `node_modules/@next/`: npm installs only the
`swc-<system>-<processor>` packages of the machine it runs on, so another system's name without our
own means a foreign folder. Without this check the start would fail in the database engine, with a
message that names neither cause nor cure.

The migrations are read with `node:sqlite`, compared by name. _Instead of_ `prisma migrate status`,
which starts a second process and answers in English prose. The register is opened only if it
exists and is not empty, since SQLite would create it.

**Revised during apply:** on 2026-12-28 the trial on a Mac ended with an empty register of 0 bytes
beside the one moved away, because Prisma makes a file where there is none. „Neu starten" had skipped
the checks and no longer does. And before the browser opens, the launcher looks whether the register
of the running software is there and not empty, and otherwise says that nothing more may be entered.
It looks at the file only and does not open it: a register busy for a moment must not lock DF out.

**Revised after review:** the register was opened read-only at first. After a power cut in the middle
of a save SQLite repairs a register when it is opened for writing, and refuses to read it before, so
every click would have been refused. It is opened for writing now, and still only read. A register
that stays locked for a second is no refusal either: a hung software holds it, and „Neu starten" is
there to end that. An empty file counts as a missing one. Because the scripts repeat the register's
path, the waiting restore's name and the status route from `src/`, tests compare them.

**D8 — The launcher never installs, builds or migrates.** A start has to be quick, work offline and
be the same every time. A mismatch is reported and is the maintainer's to solve. _Instead of_
migrating at the start, which would change the register without a backup having been taken.

**D9 — „Neu starten" is `launchctl kickstart -k`,** offered only after 15 s of silence from a running
service. The watchdog passes the stop signal on, and kills Next if it has not ended 3 s later; the
definition sets `ExitTimeOut` to 10 s, so launchd leaves it the time. _Instead of_ relying on launchd
to end both processes: the trial on 2026-12-27 (macOS 15.7.3) showed that it kills the watchdog only,
and a hung Next lived on and kept the port. SQLite survives being killed: a transaction is
complete or absent. The limit: a server that still answers the status route but shows a broken page
is not recognised. The handout names restarting the Mac for that case.

**Revised during apply:** the wait is 15 s, not 30 s. The developer found 30 s without a sign confusing
on the Mac. A start took about half a second when measured, so 15 s still leaves room for a Mac that
was just switched on and for the restart after a restore. It is measured between questions, each of which
may take 2 s, so a hung server is reported after up to 19 s; the developer is content with that.

**D10 — The log is `~/Library/Logs/FD-Management/fd-management.log`.** launchd appends to it and
never cuts it. Before a start, a file above 5 MB is renamed to `.1`, replacing the previous one. It
is not renamed while the software runs, because launchd keeps writing to the open file, and so not at „Neu starten" either. The log stays
on the machine, but an error in it may quote register data, so the handout asks DF to hand it only to
the maintainer.

**D11 — The icon is set up by `npm run install:mac`**, which writes three things: the service definition, the
log folder and `~/Applications/FD-Management.app`. Dragging the app into the Dock stays a step by
hand, _instead of_ editing the Dock's settings, whose format is undocumented. It refuses:

- any system but macOS;
- a project folder in Desktop, Documents, Downloads or iCloud Drive: macOS restricts background
  access there, and iCloud could sync a register in use;
- a Node path that contains a version (nvm, fnm, Homebrew's `Cellar`), since launchd needs an
  absolute path that lasts. `--node <path>` names another Node, so the maintainer can try the icon on
  a development Mac.

It runs the checks of D7 at the end and prints what fails, but does not stop on it. If the service is
registered from an earlier run it is stopped and unregistered first, and the command says so. `launchctl bootout` can return while the service is still stopping, so the installer waits until it is gone, for up to 15 s, before it registers anything again.

**D12 — The service definition sets the working directory to the project folder.** Next, `.env` and
the backup paths all resolve from it. Paths are escaped for XML and for AppleScript; a folder name
with a space, an umlaut or `&` is a test case.

**D13 — The launcher's German texts live in `scripts/launch/messages.mjs`.** `src/i18n/de.ts` is the
dictionary of the application and is TypeScript inside the bundle; the launcher has to work when the
build is missing. The watchdog's messages set the precedent.

**D14 — No audit entry.** Starting and restarting change nothing in the register, and a launcher
writing to it would be a second writer beside the application. It is not a further „deliberate gap",
since those are about state changes.

**D15 — The browser is opened with `open http://127.0.0.1:3000`:** the default browser, a new tab
each time. Not `localhost`, which may lead to `::1`, where another program can hold the same port. Finding an open tab would need the macOS permission to control Safari. A Safari web app
(„Zum Dock hinzufügen") is not offered: it would be a second icon that shows a dead page whenever the
software is not running.

**D16 — A new Mac is installed with `bash scripts/install-mac.sh`.** `npm run setup` cannot be the
first step, because npm comes with Node. So this is a shell script that needs nothing but macOS. In
order: Node; the refusals of D17; `npm run setup`; `npm run build`; `npm run install:mac`. It holds no
rules of its own beyond finding Node, passes `--node` on, and names the step that failed.

It accepts `/usr/local/bin/node` or the `node` on the `PATH`, in this order, if one has the major of
`.nvmrc`. The other way round, a version manager's Node would be refused (D11) even after the official
one had been installed as advised.
Otherwise it asks, then downloads the `.pkg` named in `SHASUMS256.txt` under
`https://nodejs.org/dist/latest-v<major>.x/`, compares the checksum, checks Apple's signature with
`pkgutil --check-signature`, opens it, and goes on once Node is there. The signature is what counts:
the checksum comes from the same server and only catches a broken download. _Instead of_ installing
it silently with `sudo installer`: a script that asks for the admin password in a Terminal is a bad
habit to teach, and the installer's own window does it properly. _Instead of_ Homebrew, which would
be a second thing to install and gives a path that changes (D11).

Getting the project folder onto the Mac stays a step by hand (`git clone`), since the script is in it.

**D17 — The installation refuses before it changes anything.** `install.mjs --check` runs first, with
Node alone and before any package is installed. It applies the refusals of D11 and three more:

- **packages built for another system** (D7), since replacing them would break the sandbox;
- **a register whose migrations are not those of the software**: `npm run setup` would migrate it
  without a backup. That is the update, a story of its own;
- **the software is running**, since a build would replace files under it. Only `--check` refuses
  this: `npm run install:mac` alone builds nothing and ends the software itself (D11). The message
  names the command that ends it, since the icon cannot.

A missing register is fine here, unlike at a start: `npm run setup` creates it. `npm run setup`
itself is unchanged and still migrates, as development relies on.

**D18 — `scripts/start.mjs` checks three things before it first spawns Next:** `next` can be
resolved, `.next/BUILD_ID` exists, the port is free. Each has one German sentence and ends with exit
code 1. Found when the developer started a fresh clone on the Mac. The port is the one from `-p`,
`--port` or `PORT`, else 3000, tried by listening on it for a moment. _Instead of_ recognising the
failure afterwards: the watchdog passes Next's output through and sees only exit code 1, the same as
a crash. A restart after a restore or a crash does not check again, so the watchdog's rules for
starting again stay as they are. `next` is therefore resolved after the check and no longer while the file loads.

These are not the checks of D7, which also ask for the register and its migrations: the end-to-end
tests and the sandbox start through this script too, with registers and ports of their own.

**D19 — Telemetry is switched off in `next.config.ts`,** by setting `NEXT_TELEMETRY_DISABLED`. Next
16.2.11 loads the configuration before it sets telemetry up, so one line covers building and
developing on every machine. Checked on 2026-12-27: `next start` creates no telemetry at all, so the
promise in the handout that nothing leaves the machine was kept; only the build reported. _Instead
of_ `.env`, which is local and never overwritten once it exists, a prefix in the npm scripts, which
Windows does not understand, and `next telemetry disable`, which has to be remembered per machine.

## Architecture record

- **New ADR** (next free number, 028 today): launchd runs the software on a click (D1, D2, D8).
- **Chapter 5**: the scripts of D3. **Chapter 7**: the production diagram, the watchdog paragraph,
  the environments and operations tables, and the log file as an artefact on DF's machine.
  **Chapter 2**: „no telemetry" becomes true of the
  build as well. **Chapter 9**: the ADR's row. **Chapter 12**: „Launcher" and „Watchdog" where missing.
- **Chapter 11**: a debt row for the update that is done by hand (backup, build, migrations, restart,
  in that order) and a risk row for the macOS part that no CI job proves.

## Risks / Trade-offs

- [No automated test covers launchd, the applet, the Dock or the Node installer] → The part is kept
  thin (D3), and tasks 1.1 and group 4 are a checklist on a real Mac.
- [nodejs.org changes its layout or signature] → The script stops and names the page to download from
  by hand, after which it goes on.
- [A macOS update changes `launchctl`] → Only `scripts/launch/mac/` knows it, and the dialogs name a
  log file. `npm start` keeps working as a fallback.
- [The project folder is moved, or Node removed, and the icon points nowhere] → The applet says that
  the software was not found and the maintainer is needed; repeating the command repairs it.
- [The maintainer updates the build while the software runs] → Unchanged from today, and part of the
  open point in chapter 11.

## Migration Plan

The maintainer clones the project on DF's Mac, runs `bash scripts/install-mac.sh` once and drags the
icon into the Dock. If only the icon is missing or the folder was moved, `npm run install:mac` is enough.
To undo it, delete the app, the folder in `Application Support` and the log folder, and log out once.
`npm start` works as before.
