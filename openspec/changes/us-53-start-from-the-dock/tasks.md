# Tasks

No domain, application or app group: nothing in `src/` changes, so there is no screen to look at and
no Playwright spec. No schema change, so no migration. No audit entry (design D14).

Tasks marked **(Mac)** need the developer at a real Mac, in its own Terminal and not in the sandbox.
The agent prepares the exact commands and records the answer with its date. From group 4 on they use
a **separate clone** outside the sandbox's folder (e.g. `~/FD-Management`), with a register of its
own: the shared folder holds Linux packages, and one register must never be open on both sides.

## 1. Before the icon

- [x] 1.1 **(Mac)** Try the launchd assumptions of design D2, D6 and D9 with a throwaway definition
      outside `~/Library/LaunchAgents` that runs a small Node server: `bootstrap` and `kickstart`
      work from there; it does not appear under the background items in System Settings; after
      logging out and in it does not run; a second `kickstart` leaves it alone;
      `launchctl list <label>` shows a `PID` only while it runs; `kickstart -k` replaces a server that ignores
      SIGTERM, its child included. If one fails, amend the design before going on. Remove it all.
      Prepared as `local_only/us-53-launchd-trial/trial.sh` (`run`, `after-login`, `cleanup`).
      Answer, 2026-12-27, macOS 15.7.3: all as assumed, except that launchd ended only the watchdog
      and not a hung child; D9 and task 1.4 are amended, and the repeated trial passed
- [x] 1.2 Check that both prerequisites are on this branch, rebased on `main`: `apple-icon.png` shows
      the horn, and a server started with `npm start` refuses a connection to the machine's network
      address. If either is missing, stop and say so

- [x] 1.3 Tests first for the checks of design D18: no packages, no build and a taken port each give
      their own sentence and exit code 1 without Next being spawned; the port is read from `-p`,
      `--port` and `PORT`; a restart asked for with exit code 75 does not check again. Red, then
      green. `npm run test:e2e -- --project=chromium-round-trip` still passes
- [x] 1.4 Tests first for the watchdog's stop (design D9): a child that ignores the signal is killed
      after 3 s and not before, one that ends in time is not, and the watchdog never exits while its
      child lives. One test uses real processes. Red, then green
- [x] 1.5 `scripts/setup.mjs` ends by naming both ways on: `npm run build` and `npm start` to run it as
      DF do, `npm run dev` to develop. Seen by running it
- [x] 1.6 Telemetry off in `next.config.ts` (design D19). A build whose
      `fetch` is intercepted calls `telemetry.nextjs.org` before the change and not after it, with
      `NEXT_TELEMETRY_DISABLED` unset in the shell (`NEXT_TELEMETRY_DEBUG` prints either way)

## 2. What a click decides

- [x] 2.1 Tests first in `scripts/launch/preflight.test.ts`, against throwaway SQLite files: each
      check of design D7 fails on its own, and the first failure is the one reported; packages of another
      system or another processor are refused, those of this one accepted; a migration
      missing in the register, one unknown to the software and one unfinished are each refused; a
      missing register is refused and **not created**; it is accepted while a restore is staged; a
      register in WAL mode is read and its content unchanged. Red, then `preflight.mjs`, then green
- [x] 2.2 Tests first in `scripts/launch/launcher.test.ts`, with a fake service, probe and clock: one
      test per row of the table in design D6; an answer without a `bootId` is not ours; an answer
      after 14 s opens the browser and none after 15 s does not; a service that stops while waiting is
      reported at once; `--restart` restarts and then waits; the checks run before a start and before a
      restart, and not when the software answers. Red, then `launcher.mjs` and `messages.mjs`, then green
- [x] 2.3 Tests first for the log (design D10): above 5 MB it is renamed and replaces the older one,
      below it stays, a missing file is no error. Red, then green
- [x] 2.4 `scripts/launch/open.mjs` wires the parts together and prints the outcome of design D5. Run
      by hand in the sandbox with a stand-in service: `opened` against a running server, `refused`
      with a German text for a missing `.next/BUILD_ID`

## 3. The Mac part

- [x] 3.1 Tests first for the texts and rules in `scripts/launch/mac/`: the service definition has the
      working directory, the log path, the 10 s and neither `RunAtLoad` nor `KeepAlive`; a folder with
      a space, an umlaut, a quote and `&` is escaped in the definition and in the applet; the folders
      and Node paths of design D11 are refused with their reason, `--node` is accepted. Red, then
      green
- [x] 3.2 The `launchctl` service (`isRunning`, `start` with registration on first use, `restart`) and
      the applet source with its two dialogs. Tests with a fake command runner cover registered, not
      registered, running, and still stopping after `bootout`
- [x] 3.3 `scripts/launch/mac/install.mjs` and the npm script `install:mac`: compiles the applet, sets
      its icon from the horn, writes the definition, ends with the checks and the hint to drag the
      app into the Dock. In the sandbox it refuses with the message for other systems and writes
      nothing

- [x] 3.4 Tests first for `install.mjs --check` (design D17), on throwaway folders and SQLite files:
      foreign packages, a register with a missing migration, one with an unknown migration and a
      running software are each refused and leave every file unchanged; no packages at all, no register,
      and a register that fits are accepted. Red, then green
- [x] 3.5 `scripts/install-mac.sh` (design D16). Tests first in `scripts/install-mac.test.ts`, which run
      it with stand-ins for `uname`, `node`, `npm`, `curl`, `shasum`, `pkgutil` and `open` on the
      `PATH`: Node present goes straight on; a wrong major counts as missing; declined, a wrong
      checksum and a wrong signature each stop without `open` being called; a refused `--check` stops
      before `npm run setup`; a failing step is named and ends it; the steps run in order. Red, then
      green. It uses nothing newer than the bash 3.2 of macOS

## 4. On a real Mac

- [ ] 4.1 **(Mac)** In the separate clone, `bash scripts/install-mac.sh` from start to finish: once with
      Node missing (removed for the test if it is installed), once more as a repeat. In the sandbox's
      folder it refuses and changes nothing. What had to be done by hand or was unclear goes into the
      script or the README
      So far, 2026-12-28: installed from a clone, and refused in the sandbox's folder. Not tried on a
      Mac: Node missing, which only the tests with stand-ins cover
- [ ] 4.2 **(Mac)** The checklist, one line per scenario of the spec: first click after a restart of
      the Mac; click while running; double click; no Terminal window; browser closed and reopened
      during a session; not running after logging in; register renamed; `.next` renamed; port 3000
      taken by another program; Wi-Fi off; server stopped with `kill -STOP` on the Next process, then
      „Abbrechen" and „Neu starten"; a restore from the screen; a second `install:mac`. Findings are
      fixed, each as a commit of its own, before going on
      So far, 2026-12-28, macOS 15.7.3: first click, click while running, no Terminal window, a hung
      server with „Abbrechen" and „Neu starten", the register missing before a start and lost while
      running, another program on port 3000: all good, after two fixes (a reserved word in the applet,
      the checks skipped by „Neu starten"). Then the first click after a restart of the Mac with nothing
      running before it, Wi-Fi off, a restore from the screen, and a session surviving a closed
      browser: all good. Open: double click, `.next` renamed, a second `install:mac`
- [x] 4.3 **(Mac)** The icon in the Dock is the horn and sharp, the dialogs come to the front, and
      their German reads well to the developer

## 5. Docs

- [x] 5.1 The ADR with the `record-adr` skill, and the arc42 chapters named under „Architecture
      record" in the design with the `arc42` skill, the open point on updating in chapter 11 among
      them. `npm run arc42:check` passes
- [x] 5.2 `docs/handout/betriebsanleitung.md`: „Starten und beenden" rewritten around the icon, with
      no Terminal, no bookmark and no step for quitting; the two rows of „Wenn etwas nicht
      funktioniert" that name the Terminal window; restarting the Mac as the last resort; the log file
      goes to the maintainer only. No „Terminal" is left in the file
- [x] 5.3 README: installing on a new Mac, from `git clone` over `bash scripts/install-mac.sh` to the
      Dock, what it refuses and how to undo it; `npm run install:mac` for the icon alone.
      CONTRIBUTING's table of commands gains both

## Workflow follow-up

- `/two-axis-review` of the branch (runs as the lifecycle action after apply); fix what the developer
  agrees with, each fix a commit of its own.
- Archive the change as the last commit of the same PR; then `npx openspec validate --all --strict`.
