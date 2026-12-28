# 7. Deployment view

_Last reviewed: 2026-12-28_

There is one production node and it is a laptop. That is the design, not a stage on the way to
something else — see [ADR-002](adr/002-store-the-register-in-a-single-sqlite-file.md) and
[ADR-003](adr/003-ship-without-login-and-bind-the-application-to-localhost.md).

Today that laptop is a **MacBook belonging to a member of DF's staff**, so the browser in front of
the application is **Safari**. Because it is one person's own machine, a replacement could as easily
run Windows or Linux — so the software is supported on **Safari and Chromium-based browsers**, both
gated end-to-end, rather than on whichever browser is current. See
[ADR-012](adr/012-support-safari-and-chromium-based-browsers-and-gate-both-in-ci.md). The operating
system itself constrains nothing: the process is Node and the state is one file.

## Production

```mermaid
flowchart TB
    subgraph node["DF's machine — the only production node"]
        direction TB
        icon(["Dock icon<br/><i>FD-Management.app</i>"])
        launcher["Launcher<br/><i>scripts/launch/open.mjs</i>"]
        launchd["launchd<br/><i>de.fuellhorn.fd-management</i>"]
        browser["Browser<br/><i>127.0.0.1:3000</i>"]
        watchdog["Watchdog<br/><i>scripts/start.mjs</i>"]
        subgraph proc["Node 26 process — next start"]
            next["Next.js server<br/>src/app + src/application + src/domain"]
            adapters["src/infrastructure<br/>Prisma client, system clock, backups"]
        end
        file[("data/fd.db<br/><i>SQLite</i>")]
        beside[("data/fd.db.restore-*<br/>data/sicherheitskopien/")]
        env[".env<br/><i>DATABASE_URL</i>"]

        icon -- "a click" --> launcher
        launcher -- "checks, then starts" --> launchd
        launcher -- "opens once it answers" --> browser
        launchd -- "runs, without a window" --> watchdog
        watchdog -- "spawns; again on exit 75" --> proc
        browser -- HTTP --> next
        next --> adapters
        adapters -- "file I/O" --> file
        adapters -- "file I/O" --> beside
        env -.-> adapters
    end

    backup[["Backup file<br/><i>fd-backup_….db, wherever DF keep it</i>"]]
    browser -- "download / upload" --> backup
```

**No listener beyond localhost. No inbound port. No scheduled process. No outbound request.** Next's
own default is every interface, so `scripts/start.mjs` names `127.0.0.1`; plain `next start` and
`npm run dev` do not, and are not for DF's machine. The
application makes no network call at runtime — the font is self-hosted so that a day without internet
is an ordinary day.

**DF start it with one icon in the Dock.** A click runs `scripts/launch/open.mjs`, which opens the
browser if the software answers, and otherwise checks what it needs, has launchd start it and waits up
to 15 seconds. If a running software stays silent, it offers „Neu starten". Nothing is registered at
login, and the software runs until logout or shutdown. The rules are plain Node in `scripts/launch/`,
unit-tested; what only a Mac has is in `scripts/launch/mac/` ([ADR-028](adr/028-run-the-software-through-launchd-and-start-it-only-on-a-click.md)).

**The software is two processes**, started by the icon or with `npm start`. `scripts/start.mjs` is a watchdog: it spawns `next start` with
`process.execPath` and starts it again at once when it exits with code `75`, which is how a staged
restore takes effect without anyone at the terminal. A crash is restarted after a pause, three
crashes within a minute end it for good, and a clean exit or a stop signal ends both — a server that
does not react within 3 seconds is killed. Before the first start it names missing packages, a missing
build or a taken port. The rules are
`scripts/watchdog.mjs`'s, unit-tested; the exit code has its one source there
([ADR-026](adr/026-back-up-by-download-and-restore-by-a-checked-swap-at-the-next-start.md)).

| Building block                                                   | Node                       | Notes                                                                                                         |
| ---------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `src/app`, `src/application`, `src/domain`, `src/infrastructure` | The single Node process    | One deployable; there is nothing to distribute                                                                |
| `data/fd.db`                                                     | The same machine's disk    | The entire state of the system, and the entire backup unit                                                    |
| `scripts/start.mjs`, `scripts/watchdog.mjs`                      | The same machine           | The watchdog around `next start`                                                                              |
| `~/Applications/FD-Management.app`                               | The same machine, per user | The icon: an applet compiled on the spot by `npm run install:mac`                                             |
| `~/Library/Application Support/FD-Management/`                   | The same machine, per user | The launchd service definition, deliberately not in `LaunchAgents`                                            |
| `~/Library/Logs/FD-Management/`                                  | The same machine, per user | What the software reports; a new file above 5 MB, one old one kept. ⚠️ An error in it may quote register data |
| `data/fd.db.restore-candidate`                                   | The same machine's disk    | A checked upload, waiting for „einspielen" or „Abbrechen"                                                     |
| `data/fd.db.restore-staged`                                      | The same machine's disk    | The restore the next start swaps in                                                                           |
| `data/fd.db.restore-failed`                                      | The same machine's disk    | Why the last swap failed — a reason code and the instant                                                      |
| `data/sicherheitskopien/`                                        | The same machine's disk    | The registers a restore replaced; the newest three kept                                                       |

## Environments

| Environment                        | Browser  | How it starts                                     | Database                                                                   | Clock                                         |
| ---------------------------------- | -------- | ------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------- |
| **DF's machine** (production)      | Safari   | The Dock icon, through launchd (the watchdog)     | `data/fd.db`, persistent                                                   | The wall clock                                |
| **Local development**              | Either   | `npm run dev`                                     | `data/fd.db`, reset with `npm run db:reset`, seeded with `npm run db:demo` | The wall clock                                |
| **CI — e2e, shared, Chromium**     | Chromium | Playwright starts a built server on **port 3000** | `data/e2e.db`, deleted and re-migrated per run                             | Pinned via `data/e2e-now.txt`                 |
| **CI — e2e, isolated, Chromium**   | Chromium | A second built server on **port 3001**            | `data/e2e-isolated.db`, empty                                              | Pinned via `data/e2e-isolated-now.txt`        |
| **CI — e2e, shared, WebKit**       | WebKit   | A built server on **port 3002**                   | `data/e2e-webkit.db`, deleted and re-migrated per run                      | Pinned via `data/e2e-webkit-now.txt`          |
| **CI — e2e, isolated, WebKit**     | WebKit   | A built server on **port 3003**                   | `data/e2e-webkit-isolated.db`, empty                                       | Pinned via `data/e2e-webkit-isolated-now.txt` |
| **CI — e2e, round trip, Chromium** | Chromium | `node scripts/start.mjs` on **port 3004**         | `data/e2e-round-trip/fd.db`, the folder deleted per run                    | The wall clock                                |
| **CI — e2e, round trip, WebKit**   | WebKit   | `node scripts/start.mjs` on **port 3006**         | `data/e2e-webkit-round-trip/fd.db`, the folder deleted per run             | The wall clock                                |

The isolated server exists for the specs that state something the **whole register** decides. The
first of those is the **quota**: it may not fall below the active customer count, so on a shared
database holding customers on numbers in the hundreds no quota could ever leave the register full —
nor leave one _group_ full, which since US-31 is a second way a register can run out (an even number
is BLUE and an odd one RED, so either half can be exhausted on its own). The second is **how many
afternoons have been held**, which since US-36 is what a household's missed-distribution count is
walked over: in the shared register a dozen specs start, end and seed sessions, so „missed two"
could only be asserted there as a delta. The third is **which afternoons `/ausgabetermine` lists**
(US-37), for the same reason one level up: the overview is that list, and in the shared register it
could only ever be asserted as a delta. The fourth is **that Start and Übersichten count the same**
(US-38): „nothing due" makes the „Zu erledigen" block absent, and a stale card from any other spec
would put it back. Later specs joined for the same kind of reason — that a campaign reminder is on,
or that **no backup was ever made** (US-48.8), which any other spec taking a backup would undo. Nine
specs share it, listed in `ISOLATED_SPECS` in `tests/e2e/registers.ts` — the list a reader should
trust over any count here — each emptying it in its own `beforeAll` before it starts.

The round-trip server exists for the one spec that **restores a backup** (`backup-round-trip`,
US-48.10). A restore stops the server on purpose, so it runs under the watchdog — the same
`scripts/start.mjs` DF's `npm start` runs — and is the only e2e server that does: the other two stay
on plain `next start`, where a crash fails a spec instead of being restarted into a flaky one. Its
register is a folder of its own because the safety copies land in `sicherheitskopien/` beside the
register file. `localhost-only` shares that server, because it asserts where the watchdog listens.

The engine is chosen **per invocation**, not per Playwright project: `npm run test:e2e` drives
Chromium and `npm run test:e2e:webkit` drives WebKit, each over registers of its own, so neither can
move the other's customer numbers. `tests/e2e/registers.ts` is the one place that maps an engine to
those ports and files — the specs seed the same databases the config serves, and a path spelled out
in two places is a run that seeds one register and asserts against another. See
[ADR-012](adr/012-support-safari-and-chromium-based-browsers-and-gate-both-in-ci.md) for why a second
project could not have carried it.

## Configuration

Values are never documented here — only that a setting exists, where it is set, and what breaks
without it.

| Setting             | Where set                                                                  | Default                                               | Required | Effect                                                                                                                                                                                                                                                                                                                                                 |
| ------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`      | `.env` (copied from `.env.example`); overridden per job in CI              | `file:../data/fd.db`                                  | **Yes**  | Which SQLite file is the register. ⚠️ Prisma resolves a relative `file:` path **relative to `prisma/schema.prisma`**, which is why it starts `../data/`. The Prisma CLI and the generated client resolve it from different working directories — a known footgun                                                                                       |
| `FD_FIXED_NOW_FILE` | Playwright `webServer.env` only                                            | unset                                                 | No       | Names a file holding an ISO instant that `systemClock` returns instead of the wall clock. Read from the environment **once at module load**, so a running deployment cannot acquire a fixed clock; the file itself is re-read on every call, so a spec can move "today" without restarting the server. Unreadable content falls back to the wall clock |
| `NODE_ENV`          | Set by the npm scripts                                                     | `development` locally, `production` under `npm start` | No       | Outside production the Prisma client is cached on `globalThis`, so hot reload does not exhaust the connection pool                                                                                                                                                                                                                                     |
| Node version        | `.nvmrc`, `engines` in `package.json`, and the devcontainer's Node feature | 26                                                    | **Yes**  | CI reads `node-version-file: .nvmrc`; the app is not tested on anything else. The devcontainer pin is the one CI cannot see, so it has to be moved by hand — see [ADR-011](adr/011-track-the-newest-even-numbered-node-release.md)                                                                                                                     |

No secret exists in this system: there is no credential, no API key and no token, because there is no
service to authenticate to.

## Operations

| Task                         | Command / procedure                                                      | Notes                                                                                                                                                                                                                                                                                                            |
| ---------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Install on a new Mac         | `bash scripts/install-mac.sh`                                            | Helps to install Node, then setup, build and icon. Refuses a folder macOS or iCloud interferes with, packages of another system, a register that needs a migration, and a running software                                                                                                                       |
| Set up the icon alone        | `npm run install:mac`                                                    | After the folder was moved. Ends a running software first                                                                                                                                                                                                                                                        |
| Install the parts, or update | `npm run setup`                                                          | Dependencies, `.env`, client, migrations and seed in the one order that works — `prisma generate` must follow `.env` or the client cannot resolve `DATABASE_URL`. Idempotent, and never overwrites an existing `.env` or seeds over existing settings                                                            |
| Start                        | The Dock icon, or `npm start` in a terminal                              | At `http://localhost:3000`, of the last build. Both run the watchdog, which a restore needs; plain `next start` stops after staging one, and the screen asks for a start by hand                                                                                                                                 |
| Stop                         | Log out, or `launchctl bootout gui/$(id -u)/de.fuellhorn.fd-management`  | The icon has no way to quit, on purpose                                                                                                                                                                                                                                                                          |
| Apply migrations             | `npx prisma migrate deploy`                                              | Run after every update; `npm run setup` already includes it                                                                                                                                                                                                                                                      |
| Seed policy values           | `npm run db:seed`                                                        | Idempotent; writes no audit entry. Provisional: quota 240, €2.00 and €1.00 per head, a €5.00 cap — the seeded quota is **not** DF's real one (see below). **Real:** the egg rule, 3 → 6, 5 → 12, 8 → 18, which DF confirmed. All of them are changed on `/einstellungen`                                         |
| Reset the local database     | `npm run db:reset`                                                       | Deletes `data/fd.db`, re-applies migrations, re-seeds. **Required after any migration-history rewrite** — the first symptom of skipping it is the settings screen reporting nothing is configured                                                                                                                |
| Demo data                    | `npm run db:demo`                                                        | 20 synthetic households written _through the real use cases_ with a wound clock, so the result is a database the application could have produced                                                                                                                                                                 |
| **Backup**                   | Einstellungen → Datensicherung → „Jetzt sichern"                         | By hand, by DF; the Start screen says when one is due. A `VACUUM INTO` copy, checked before it is handed out, downloaded as `fd-backup_<YYYY-MM-DD>_<HH-MM>_v<version>.db`. Where it is kept is DF's choice ([ADR-026](adr/026-back-up-by-download-and-restore-by-a-checked-swap-at-the-next-start.md))          |
| **Restore**                  | Einstellungen → Datensicherung → „Prüfen", then „Stand vom … einspielen" | Refused while a session runs. The software restarts and swaps the file in; the register it replaces goes to `data/sicherheitskopien/`. A failed swap is shown there with its reason, and the waiting file can be discarded. On a new Mac: `bash scripts/install-mac.sh`, then restore the backup from the screen |

> **TODO:** DF's real customer quota. The seed's 240 is a placeholder and DF serves roughly 250
> households, so it is wrong in the direction that matters — `updateSettings` refuses a quota below
> the active count, so a fresh install seeded too low cannot take the register it is meant to hold.
> Confirm the number with DF and set the seed to it before go-live.

## Build pipeline

`.github/workflows/ci.yml`, on every push to `main` and every PR into it. All on `ubuntu-latest`;
every job that compiles or tests the app does `npm ci` then `npx prisma generate`. The end-to-end work is a matrix job `e2e` with one leg
per engine, plus a tiny aggregate job named **`e2e-tests`** that gates on it — because a matrix
publishes a check per _leg_ (`e2e (chromium)`), never one under the job's own name, and
`e2e-tests` is the context `main`'s ruleset requires. Without the aggregate the required check is
never produced and every PR blocks on a report that cannot arrive:

| Job                         | Gates                                                                                                                                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `lint-and-typecheck`        | `npm run lint` (**including the architecture boundary rules**), `npm run typecheck`, `npx prisma validate`                                                                                                   |
| `unit-tests`                | `npm run test:coverage` — the 100 % gate on `src/domain` and `src/application`                                                                                                                               |
| `build`                     | `npm run build`                                                                                                                                                                                              |
| `docs-check`                | `arc42.py check` over `docs/architecture/` — Python standard library only, no `npm ci`                                                                                                                       |
| `openspec`                  | `npx openspec validate --all --strict`, and the committed OpenSpec skills match the pinned CLI ([ADR-027](adr/027-specify-with-openspec-not-prds-and-a-ralph-loop.md))                                       |
| `e2e-tests` (needs `build`) | Playwright against the built app on fresh SQLite files, **once per supported engine** (Chromium, WebKit) in parallel legs with `fail-fast: false`; each leg uploads its own report as an artifact for 7 days |

A workflow-level dummy `DATABASE_URL` exists only so `prisma validate` and `next build` can resolve
`env("DATABASE_URL")`. `codeql.yml` runs on the same triggers plus a weekly cron, and Dependabot is
configured. Locally, Husky runs lint-staged pre-commit and the unit suite pre-push.

## If DF ever outgrows one machine

The path is a provider change in `schema.prisma` from `sqlite` to `postgresql`, new migrations, and
TLS in front. The application and domain layers do not move, because they only ever see the ports.
That path would also reopen [ADR-003](adr/003-ship-without-login-and-bind-the-application-to-localhost.md):
a networked deployment needs authentication.

---

Previous: [6. Runtime view](06-runtime-view.md) · Next: [8. Cross-cutting concepts](08-crosscutting-concepts.md)
