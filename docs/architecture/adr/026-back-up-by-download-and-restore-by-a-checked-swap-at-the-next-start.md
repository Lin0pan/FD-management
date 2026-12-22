# ADR-026 — Back up by download and restore by a checked swap at the next start

- **Status:** Accepted
- **Date:** 2026-12-22
- **Deciders:** DF's developer, with DF on backing up by hand and on what a due backup is (the review
  of the prototype on 22.12.2026, `tasks/prd-us-48-datensicherung.md` „Open Questions" 1–16)

## Context

`data/fd.db` is the whole state of the system
([ADR-002](002-store-the-register-in-a-single-sqlite-file.md)), and until US-48 nothing copied it:
risk #1 in [chapter 11](../11-risks-and-technical-debt.md) and the unverified
[scenario Q6](../10-quality-requirements.md#scenarios). DF have no IT staff, so a backup that needs
a terminal or knowledge of SQLite is one that is not made, and a restore that needs them is one that
cannot be done on the day it is needed.

Three facts shape the answer. The register is a file that a running Prisma client holds open, WAL
included, so copying it with `cp` while the software runs can produce a torn file, and replacing it
under the client is not possible at all. The schema moves on with every release, so a backup taken
months ago is a database on an older migration history. And a restore replaces everything entered
since the backup was taken — the most destructive act the software offers, done perhaps once in its
life by someone who has never done it before.

## Considered options

- **Download a `VACUUM INTO` copy; restore by checking, migrating a copy, staging it and swapping it
  in at the next start under a watchdog** — chosen.
- **A live swap** — rejected. Prisma holds the register open while the software runs, so the file
  cannot be replaced underneath it; the one moment nothing holds it is before the server's start.
- **A server-side backup folder** (the software writes backups to a directory of its own) —
  deferred, not refused (PRD non-goals). A download puts the file wherever the browser's download
  setting says, which leaves where it is kept to DF.
- **Automatic, scheduled backups** — refused by DF (decision 1): backups are made by hand, and a
  warning says when one is due.
- **A native file dialog** to pick where the backup goes — rejected. It is platform-specific, and
  out of reach of the e2e suite on both engines
  ([ADR-012](012-support-safari-and-chromium-based-browsers-and-gate-both-in-ci.md)); Safari's
  „Bei jedem Download fragen" gives DF the same choice.
- **Reading the version in the file name** to decide whether a backup fits — rejected. A name can be
  changed; the migration history inside the file (name **and** checksum, `compareMigrationHistories`)
  cannot be changed without changing the file. The version stays in the name for people only.

## Decision

„Jetzt sichern" makes a `VACUUM INTO` copy of the register, writes its own `backup.created` entry into
that copy, checks it as a restore would be checked, and hands it to the browser as a download; the
live register records the backup once the browser has the whole file. „Sicherung einspielen" checks
an uploaded file first — SQLite header, `integrity_check`, migration history — migrates a backup from
an older version **on the candidate copy**, and shows what it holds, writing nothing. A second,
explicit button stages exactly that file (by its SHA-256), refused while a distribution session runs.
The server then exits with code `75`; the watchdog `scripts/start.mjs`, which `npm start` runs, starts
it again, and `src/instrumentation.ts` swaps the staged file in before anything opens the register,
after copying the register it replaces into `data/sicherheitskopien/`, of which the newest three are
kept.

## Consequences

- **Every backup that leaves the software has passed the check a restore applies**, so a backup that
  could not be restored is never handed out (`BackupVerificationFailed`).
- **A restore can be done by DF, from the screen, with no one at the terminal** — as long as the
  software was started with `npm start`. Started with plain `next start`, it stops after staging and
  the screen asks for a start by hand.
- **`prisma` is a runtime dependency.** Migrating an older backup runs the Prisma CLI, spawned with
  `process.execPath` rather than `npx`; an installation without it refuses an older backup before
  anything is staged (`BackupNeedsMigrationTool`), and still restores one of the same version.
- **Pre-release, every older backup is refused once the history is regenerated**
  ([ADR-009](009-regenerate-migration-history-until-fd-holds-real-data.md)): a regenerated `init`
  shares neither name nor checksum with the migrations in an older file, which reads as `DIVERGED`.
  Acceptable while DF hold no real data.
- **After go-live, a migration edited after the fact makes every backup containing it
  unrestorable**, for the same reason. This is one more argument for the append-only rule ADR-009
  switches to, and the reason the checksum is compared at all.
- **No downgrade.** A backup from a newer version is refused, because migrations only run forwards.
- **The swap happens at start-up, so it can fail where nobody is looking.** A failed swap leaves a
  reason code beside the register (`fd.db.restore-failed`) which Einstellungen shows until the waiting
  file is discarded or a later start succeeds; the register in force is untouched.
- **Customer data accumulates on DF's disk**: up to three safety copies, plus whatever downloads DF
  keep. Where backups are kept, for how long and whether encrypted is DF's choice, deliberately not
  addressed by the software.
- **Writes from another tab in the moment between staging and the restart are lost**, accepted by DF
  (decision 9) on one workstation.
  The moment can stretch — a start nobody supervises, or a swap that failed — so a distribution
  session cannot be started or reopened while a restore waits (`SessionWhileRestoreWaits`); other
  writes in that window are still lost with it.
- Revisit if DF ever want backups without someone clicking — that is the deferred server-side
  folder above, and autostart at boot, which is a topic of its own (PRD non-goals).

## More information

- [Chapter 7 — deployment view](../07-deployment-view.md), [chapter 10 — Q6](../10-quality-requirements.md#scenarios),
  [chapter 11 — risks](../11-risks-and-technical-debt.md)
- [ADR-009 — regenerate migration history until DF holds real data](009-regenerate-migration-history-until-fd-holds-real-data.md)
- `tasks/prd-us-48-datensicherung.md`
- `src/domain/backup/`, `src/application/backup/`, `src/infrastructure/backup/database-backups.ts`,
  `src/instrumentation.ts`, `scripts/start.mjs`, `scripts/watchdog.mjs`
- `tests/e2e/backup-round-trip.spec.ts`, `src/infrastructure/backup/backup-with-data.test.ts`
