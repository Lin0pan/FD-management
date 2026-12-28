# Proposal

## Why

DF start the software themselves, on a Mac that is shut down now and then. Today that takes a
Terminal window which must stay open: it looks strange to people who do not know it, and closing it
by accident stops the software in the middle of a distribution.

## What Changes

Today the software is started with `npm start` in a Terminal window and runs as long as that window
is open. The browser is opened separately, through a bookmark. When something is wrong, the reason
stands in English in the Terminal. The handout already promises an icon in the Dock that does not
exist yet.

- DF get one icon in the Dock, „FD-Management", with the horn. It is the only thing they use to
  start the software. No window appears.
- A click brings the software to the screen whatever state it is in: it starts it if it is not
  running, waits until it answers and opens the browser. If it is already running, it only opens the
  browser.
- Before a start, the click checks what the software needs. If something is missing, a German dialog
  says what, and nothing is started.
- If the software runs but does not answer for 15 seconds, a dialog offers „Neu starten".
- The software then runs in the background until logout or shutdown. Nothing starts at login.
- What the software reports goes to a log file, which the error dialogs name.
- The maintainer sets up a new Mac with one command, once the project folder is on it. It helps to
  install Node if that is missing, then installs the packages, creates the register, builds the
  software and creates the icon. Today only the packages and the register have a command.
- `npm start` says plainly when the software is not installed yet or its port is taken. Today the
  first ends in a stack trace and the second is reported as three crashes.
- `npm run setup` ends by naming the way to run the software as DF do, not only `npm run dev`.
- Building the software no longer reports usage to the maker of Next.js, which it does today. The
  running software never did.

Affected: everyone at DF who starts the software, and the maintainer, who installs it. No screen of
the application changes.

**Prerequisites**, each a PR of its own, both merged on 2026-12-27:

- The horn icon (PR #197).
- Binding the server to this machine only (PR #198). ADR-003 demands it, but `npm start` listened on
  every network interface. A server that runs unseen in the background would have made that worse.

**Non-goals**

- No start at login. The click is the only trigger.
- No way to quit from the icon: logout and shutdown end the software.
- No update. Taking a backup, building, migrating and restarting stays the maintainer's work by hand;
  it is recorded as an open point in arc42 chapter 11 and is a story of its own.
- No Windows or Linux version. The checks are written so that one can be added.
- No reuse of a browser tab that is already open: every click opens another.
- No button, page or message inside the application.
- No signed or downloadable installer, and Node is not installed silently: the official installer
  opens and is clicked through by hand.

## Capabilities

### New Capabilities

- `software-start`: how the software is started, what is checked before, what the user is told when it
  does not start or does not answer, and how long it runs.

### Modified Capabilities

None. `backup-restore` was checked: a restore still restarts the software by itself, because the same
watchdog runs, and its request to start „von Hand" now means a click on the icon.

## Impact

- **Code**: new files under `scripts/`, one of them a shell script, and one npm script for the icon.
  `npm start`, `npm run setup` and `next.config.ts` change slightly. Nothing in `src/`, no schema
  change, no new dependency.
- **On the Mac**: an app in the user's `Applications` folder, a service definition and a log file in
  the user's `Library`. Only Node's own installer needs administrator rights.
- **Docs**: a new ADR, arc42 chapters 2, 5, 7, 9, 11 and 12, the README and the handout.
