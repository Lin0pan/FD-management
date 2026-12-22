# PRD: Datensicherung — back up and restore the register (US-48)

> **Source:** the prototype on `feat/datensicherung-prototype` (commit `f635558`, 29.10.2026),
> reviewed with DF's developer on 2026-12-22. Every point was settled in that review. The working
> notes are `local_only/datensicherung/brainstorm.md` and `review-2026-12-22.md`; they are not
> checked in, so this PRD is the record. Run as a Ralph batch:
> `scripts/ralph/prds/46-us-48-datensicherung.json`.

## Introduction

`data/fd.db` is the whole state of the system, and nothing copies it. That is risk #1 in
`docs/architecture/11-risks-and-technical-debt.md`: a disk failure loses the register with no way
back.

This story gives DF a **„Datensicherung"** section in Einstellungen:

- **„Jetzt sichern"** downloads a consistent copy of the register. The file name carries the date
  and the software version.
- **„Sicherung einspielen"** takes a backup file in two steps. First it is **checked** and its
  contents shown. Then, on a second button that names the backup's date, it is **restored**. The
  software restarts to swap the file in, and the register it replaces is kept as a safety copy.
- A **warning on the start page** says when a distribution session has ended since the last backup.

Backups are made by hand, deliberately. Where DF keep the file (cloud, USB stick) is DF's choice
and none of the software's business.

### Where things stand today

The prototype works and DF's developer has used it by hand. It is built in layers like the rest of
the code:

| Layer         | File                                                                                                                       |
| ------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Rules         | `src/domain/backup/backup.ts`: `compareMigrationHistories` (name **and** checksum), `backupFileName`, `safetyCopyFileName` |
| Use cases     | `src/application/backup/`: `createBackup`, `readLastBackup`, `stageRestore`, `applyStagedRestore`, `readRestoreStatus`     |
| Ports         | `DatabaseBackups`, `ProcessControl` in `src/application/ports.ts`                                                          |
| File adapter  | `src/infrastructure/backup/database-backups.ts`: `VACUUM INTO`, inspection, `prisma migrate deploy`, staging, swap         |
| Start-up swap | `src/instrumentation.ts`: swaps a staged restore in before anything opens the register                                     |
| Watchdog      | `scripts/start.mjs`: `npm start` runs `next start` under it; exit code `75` means „restart now"                            |
| Screen        | `src/app/einstellungen/backup-panel.tsx`, `POST /einstellungen/datensicherung`, `GET …/datensicherung/status`              |

Audit entries: `backup.created`, `backup.restoreStaged`, `backup.restored`.

What the prototype lacks, and this PRD adds: a check-then-confirm restore, a refusal while a
session runs, a visible reason when the swap fails, verified backups, a backup that knows its own
date, the start-page warning, a runtime-safe Prisma CLI, pruned safety copies, e2e coverage in both
engines, and the ADR and documentation.

## Goals

- DF can back up with one click and see on the start page when a backup is due.
- A restore cannot happen by accident: DF see what is in the file (date, households, last session)
  before a second, explicit button replaces the register.
- A restore can neither lose an afternoon at the counter (refused while a session runs) nor fail
  silently (the reason is on screen, and the waiting file can be discarded).
- Every backup that leaves the software has passed the same check a restore applies.
- The full round trip — back up, change, restore, the change is gone — is proved in CI on both
  engines, so the routine does not depend on anyone testing each backup by hand.

## User Stories

### US-48.1: Bring the prototype onto the batch branch, green against today's `main`

**Description:** As a developer, I need the prototype's code as the starting point, so the batch
hardens a working feature rather than rewriting it.

**Acceptance Criteria:**

- [ ] On the batch branch, `git merge --no-ff origin/feat/datensicherung-prototype` (it merges
      cleanly onto `main` as of 2026-12-22). If the remote branch is missing, use the local
      `feat/datensicherung-prototype`.
- [ ] The prototype was written against `main` of 2026-10-29. Fix whatever US-43 to US-47 broke
      (fakes, port signatures, `de.ts` structure) so every gate is green. No behaviour change in this
      story beyond what compiling requires.
- [ ] `.gitignore` covers `/data/*.db.restore-*` and `/data/sicherheitskopien/` (the prototype
      adds both; check they survived the merge). `git status` after a restore shows no file under
      `data/`.
- [ ] `npm run lint`, `npm run typecheck`, `npm run test:coverage`, `npm run test:e2e` and
      `npm run test:e2e:webkit` pass.

### US-48.2: Runtime-safe migrations, line endings, a scoped upload limit, pruned safety copies

**Description:** As a developer, I need the restore to work on DF's machine whatever way the
software was installed, and to leave no unbounded pile of customer data behind.

**Acceptance Criteria:**

- [ ] `prisma` moves from `devDependencies` to `dependencies` in `package.json` (same version
      range), `package-lock.json` updated.
- [ ] `migrateWithPrismaCli` (`src/infrastructure/backup/database-backups.ts`) no longer uses
      `npx`. It spawns `process.execPath` with the CLI resolved from `node_modules`
      (`createRequire(import.meta.url).resolve("prisma/build/index.js")` or equivalent), the way
      `scripts/start.mjs` starts Next. No `cmd.exe` branch is needed any more.
- [ ] `DatabaseBackups` gains a way to tell whether migrating is possible (e.g.
      `canMigrate(): Promise<boolean>`: the CLI resolves). When it is not, a backup that needs
      migrating (`BEHIND`) is refused with a new typed error `BackupNeedsMigrationTool` before
      anything is staged. A backup of the same version still restores.
- [ ] `.gitattributes` gains `*.sql text eol=lf`, so a Windows checkout computes the same migration
      checksums as macOS and Linux.
- [ ] The upload no longer goes through a server action. It is a `POST` route handler (e.g.
      `POST /einstellungen/datensicherung/pruefen`) that reads the request body itself.
      `experimental.serverActions.bodySizeLimit` is **removed** from `next.config.ts`, so every
      other server action is back to Next's default limit. The route refuses a body over 200 MB
      with the `noFile`-style refusal.
- [ ] After `preserveCurrent` writes a safety copy, only the **3 newest** safety copies remain in
      the safety-copy folder; older ones are deleted. Which names to delete is a pure domain function
      (e.g. `safetyCopiesToDelete(names, keep)`) that orders by the timestamp in the name and ignores
      files that do not match the safety-copy pattern. The `3` is a named constant: it is a technical
      limit, not a DF policy value.
- [ ] Domain TDD for the pruning rule, e.g. `keeps the three newest safety copies`,
      `never deletes a file that is not a safety copy`. Integration test: a fourth restore leaves
      three copies, the oldest gone.
- [ ] Typecheck, lint and `npm run test:coverage` pass.

### US-48.3: Every backup is checked before it leaves, and carries its own date

**Description:** As DF, I want a backup that is known to be restorable, and a „Letzte Sicherung" that
is true — also right after a restore.

**Acceptance Criteria:**

- [ ] After `VACUUM INTO`, the adapter checks the snapshot file the way a restore checks a candidate:
      `PRAGMA integrity_check` is `ok` and its migration history compares `CURRENT` with the
      software's. If not, `createBackup` throws a new typed error `BackupVerificationFailed`, nothing
      is handed out and nothing is logged. The screen shows the existing `createFailed` message.
- [ ] **The backup carries its own entry.** Before the file is read out, a `backup.created` audit
      entry (with the file name) is written **into the snapshot file itself**, so a restored register
      knows when its backup was taken. The live register is not touched by this step.
- [ ] **The live register records the backup only once the browser has the whole file.** The panel
      fetches the backup as a blob (as the prototype does). Only after the blob is fully received does
      it call a second endpoint (e.g. `POST /einstellungen/datensicherung/erhalten` with the file
      name), whose use case writes `backup.created` into the live register. A failed or aborted
      transfer leaves „Letzte Sicherung" unchanged.
- [ ] After restoring a backup, „Letzte Sicherung" shows **that backup's** date, not „Noch keine
      Sicherung".
- [ ] TDD against fakes, e.g. `refuses to hand out a backup that fails its own check`,
      `records a backup only once it has been received`,
      `a restored register knows when its backup was taken`. Integration test for the entry inside the
      snapshot file.
- [ ] Typecheck, lint and `npm run test:coverage` pass.

### US-48.4: Checking a backup — what is in it, without changing anything

**Description:** As DF, I want to see what a backup file holds before deciding to restore it, so I
never restore the wrong one. Checking alone is also the drill DF can do on their only installation.

**Acceptance Criteria:**

- [ ] A use case (e.g. `checkBackup(content)`) receives the file as the candidate, runs the
      prototype's checks (SQLite header, integrity, migration history, migrating a `BEHIND` file **on
      the candidate**) and returns a summary. Every refusal of the prototype's `stageRestore` moves
      here with its typed error; on a refusal the candidate is discarded.
- [ ] The summary, read from the (migrated) candidate: - **the backup's date**: the newest `backup.created` entry in the file, or `null` for a file
      that has none (made before US-48.3). The screen then says „Datum unbekannt". - **the number of households** on the register in the file (not archived) - **the date of the last ended distribution session** in the file, or `null` - **the number of migrations applied** to bring it up to date - **a token** naming exactly this candidate (e.g. the SHA-256 of the uploaded bytes)
- [ ] Checking writes **no audit entry** and leaves the live register and any staged restore
      untouched. The candidate stays in place for step 2.
- [ ] Discarding a checked candidate (the „Abbrechen" of US-48.5) is a use case of its own that
      deletes the candidate and writes no audit entry.
- [ ] `stageRestore` now takes the token instead of the file. It refuses with a new typed error
      `BackupCandidateChanged` when no candidate exists or its token differs (a second tab uploaded
      another file in between). It does **not** re-check the file.
- [ ] The port grows what the summary needs (e.g. `summariseCandidate()`), implemented in the
      adapter with a Prisma client on the candidate file.
- [ ] TDD against fakes, one named test per rule, e.g. `shows the date the backup was taken`,
      `says the date is unknown for a backup that does not carry one`,
      `writes nothing to the log on checking`, `refuses to restore a file other than the one checked`.
      Integration test: the summary of a seeded register.
- [ ] Typecheck, lint and `npm run test:coverage` pass.

### US-48.5: Restoring in two steps on the screen, refused while a session runs

**Description:** As DF, I want a restore to ask once more with the backup's date, and to be refused
while an afternoon is running, so nothing entered at the counter is lost.

**Acceptance Criteria:**

- [ ] The „Datensicherung" section, top to bottom: „Letzte Sicherung: …" (or „Noch keine
      Sicherung"); **„Jetzt sichern"** (primary); then, with distance, a sub-heading **„Sicherung
      einspielen"** with a file field „Sicherungsdatei" and a secondary button **„Prüfen"**.
- [ ] After a successful check, the section shows the summary of US-48.4, e.g.
      „Stand vom 12.10.2026, 14:05 · 238 Haushalte · letzte Ausgabe am 10.10.2026", plus „N
      Änderungen an der Datenbank werden nachgezogen." when migrations were applied. Below it the
      one-way-door sentence **„Alles, was danach eingegeben wurde, geht verloren."** (§8: a one-way
      door earns a hint). The prototype's longer `restoreWarning` is replaced by this.
- [ ] Two buttons: **„Stand vom 12.10.2026 einspielen"** (destructive styling, the date in the
      label) and **„Abbrechen"**. No typed confirmation word, no extra dialog. For a backup without a
      date the button reads „Diese Sicherung einspielen".
- [ ] **While a distribution session runs**, step 2 is refused: `stageRestore` throws a new typed
      error `RestoreDuringRunningSession` (checked first, before the token). The section shows,
      after a check, „Während einer laufenden Ausgabe kann keine Sicherung eingespielt werden." and
      the restore button is disabled. Checking itself is still allowed.
- [ ] A refusal at step 1 shows its German message (the prototype's `errors.*`, plus messages for
      the new typed errors), in the notice tier the prototype gives it.
- [ ] After step 2 the prototype's restart flow is unchanged: the page waits for a new `bootId` and
      then reports „Die Sicherung ist eingespielt." (or the by-hand / overdue messages).
- [ ] Strings only in `src/i18n/de.ts` (`de.settings.backup`). Real `<label>`s; everything reachable
      by keyboard; the summary is announced (`role="status"` or equivalent).
- [ ] Looked at with the `playwright-cli` skill (accessibility snapshot and screenshot),
      `ui_styling_guide.md` §11.
- [ ] Typecheck and lint pass.

### US-48.6: A failed swap says why, and the waiting backup can be discarded

**Description:** As DF, I want to see on the screen when a restore could not be swapped in and why,
and be able to drop the waiting file, instead of the reason sitting in a server log.

**Acceptance Criteria:**

- [ ] When `applyStagedRestore` fails at start-up, the reason is recorded beside the register (e.g.
      `fd.db.restore-failed`, JSON with the instant and a **reason code**, never German text). Codes
      at least: `SAFETY_COPY_FAILED` (the copy of the current register could not be written, e.g. a
      full disk), `SWAP_FAILED` (the rename failed), `UNKNOWN`. The staged file stays where it is.
- [ ] A swap that **succeeded** is never reported as failed: if only the `backup.restored` audit
      entry cannot be written, that is logged and the restore counts as done. A test says so.
- [ ] `readRestoreStatus` returns the failure (code and instant) when there is one. The settings
      section shows, whenever a failure is recorded — also on a later visit, not only right after the
      restart — „Die Sicherung konnte beim Neustart nicht eingespielt werden. Es gilt weiter der
      bisherige Stand." plus the reason in German, and a button **„Wartende Sicherung verwerfen"**.
- [ ] A staged restore that waits without a recorded failure (e.g. the software was stopped by
      hand) is shown too: „Eine geprüfte Sicherung wartet darauf, beim nächsten Start eingespielt zu
      werden." with the same discard button.
- [ ] Discarding (new use case, e.g. `discardStagedRestore`) deletes the staged file and the failure
      note and writes an audit entry `backup.restoreDiscarded`. The next start swaps nothing.
- [ ] A new attempt after a failure (start again with the file still staged) clears the failure note
      when it succeeds.
- [ ] TDD against fakes, e.g. `records why the swap failed and keeps the backup waiting`,
      `does not call a restore failed when only its log entry could not be written`,
      `discards a waiting backup and says so in the log`. Integration test for the failure note.
- [ ] Looked at with the `playwright-cli` skill. Typecheck, lint and `npm run test:coverage` pass.

### US-48.7: The rule for „a backup is due"

**Description:** As a developer, I need one rule that decides whether a backup is due, so the start
page and the end of a session cannot disagree.

**Acceptance Criteria:**

- [ ] A pure domain function (e.g. `backupReminder(lastBackupAt, sessionsEndedSince, today)`) returns
      one of: - `NEVER`: no backup has ever been made. **Always** shown, also with no session yet. - `DUE` with the number of sessions ended since the last backup (≥ 1) and the whole calendar
      days since it (Europe/Berlin, using the project's existing day helper) - `UP_TO_DATE`: no session has ended since the last backup.
- [ ] A session counts if it **ended** after the last backup — free sessions (US-47) count, a running,
      discarded or reopened-and-not-yet-ended one does not.
- [ ] A use case (e.g. `readBackupReminder`) reads the last backup (`backup.created` in the live
      register) and the sessions ended since through the ports (a new `countEndedSince(at)` on
      `DistributionSessionRepository`, or `listEnded` filtered in the use case) and the `Clock`.
      It writes nothing.
- [ ] Strict TDD with named boundary tests against a fake clock, e.g.
      `is due once a session has ended after the last backup`,
      `is not due for a session that ended before the backup`,
      `is due for ever when no backup was ever made`, `counts a free session like any other`,
      `does not count a running session`; days across midnight and across 29 February.
- [ ] `npm run test:coverage` passes (100% domain and application); typecheck and lint pass.

### US-48.8: The warning on the start page and after ending a session

**Description:** As DF, I want to be told when a backup is due, where I look every distribution day,
so a backup is not forgotten.

**Acceptance Criteria:**

- [ ] On the start page `/`, when the reminder is `NEVER` or `DUE`, a notice sits **above „Zu
      erledigen"** (it is not a countable list, so it is not one of the to-dos): - `DUE`: **„Letzte Sicherung vor 9 Tagen, seitdem 1 Ausgabe."** (singular and plural:
      „1 Ausgabe" / „2 Ausgaben", „vor 1 Tag" / „heute" for 0 days) - `NEVER`: **„Noch keine Sicherung."** - plus a link **„Jetzt sichern"** to the section in Einstellungen (an anchor, e.g.
      `/einstellungen#datensicherung`).
- [ ] `UP_TO_DATE` shows nothing on `/`.
- [ ] It is a warning in the existing notice styling (`ui_styling_guide.md`), stated in words, not
      colour alone. If an icon is added it follows CLAUDE.md's icon rule and is registered in
      `ui_styling_guide.md` §12.
- [ ] **Right after a session is ended**, the ending confirmation on `/ausgabe` carries the same
      sentence and link when the reminder is due (it always is right after an ending: the session
      just ended after any backup, including one made during it).
- [ ] Taking a backup and returning to `/` makes the notice disappear (e2e).
- [ ] Strings only in `src/i18n/de.ts`, one helper for the sentence so the two places cannot drift.
- [ ] e2e: no backup → notice on `/`; back up → gone; end a session → notice on the ending
      confirmation and on `/`.
- [ ] Looked at with the `playwright-cli` skill. Typecheck and lint pass.

### US-48.9: The watchdog is tested and shares its exit code

**Description:** As a developer, I need the watchdog's rules under test, since every restore and every
crash at DF's depends on them.

**Acceptance Criteria:**

- [ ] The decision in `scripts/start.mjs` (restart on `75`, stop on `0` or a stop signal, restart a
      crash after a pause, give up after 3 crashes within 60 s) is a pure function in a module of its
      own (e.g. `scripts/watchdog.mjs`) that `start.mjs` calls. The spawning stays in `start.mjs`.
- [ ] Unit tests for every rule (vitest; add the path to the vitest `include` if needed, outside the
      coverage gate), e.g. `restarts at once when asked to`, `stops for good on a clean exit`,
      `gives up after three crashes within a minute`, `forgets crashes older than a minute`.
- [ ] The restart exit code `75` has one source: `src/infrastructure/process-control.ts` and the
      watchdog read the same constant, or a test fails when they disagree.
- [ ] `npm run test:coverage`, typecheck and lint pass.

### US-48.10: The round trip proved end to end, an older backup proved with data

**Description:** As DF's developer, I want the whole routine proved in CI on both engines, so no one
has to test each backup by hand.

**Acceptance Criteria:**

- [ ] **e2e round trip**, Chromium and WebKit: back up (the download arrives, its name matches
      `fd-backup_YYYY-MM-DD_HH-MM_vX.Y.Z.db`) → register a new household → check the backup (summary
      shows the date and the household count without the new one) → restore → wait for the restart →
      the new household is gone, the seeded ones are there, „Letzte Sicherung" shows the backup's date,
      a safety copy exists.
- [ ] The restore stops the server, so the round trip runs against a server of its own, started
      **under the watchdog** (`node scripts/start.mjs`) with its own register per engine
      (`tests/e2e/registers.ts`, ADR-012). No other spec uses that server.
- [ ] e2e: a restore is refused while a session runs; a file that is not a backup is refused with
      its message; „Abbrechen" after a check leaves everything as it was.
- [ ] **Integration test, older backup with data:** a seeded register with today's schema, plus an
      additional test migration in a **copy** of `prisma/` (e.g. a nullable column), is checked
      against that copy → `BEHIND`, migrated, and every household and hand-out is still there after
      the migration.
- [ ] Integration tests the prototype lacks: a backup taken while another connection writes is
      consistent; a failed migration leaves the live register untouched.
- [ ] Both `npm run test:e2e` and `npm run test:e2e:webkit` pass. Typecheck and lint pass.

### US-48.11: ADR, architecture record, CLAUDE.md and the handout

**Description:** As DF and as the next developer, I want the decisions behind backing up and
restoring recorded, and DF's handout to say how to do it.

**Acceptance Criteria:**

- [ ] An ADR via the `record-adr` skill (next number, ADR-026): **a backup is a download made with
      `VACUUM INTO`; a restore is checked against the migration history, migrated on a copy, staged,
      and swapped in at the next start under a watchdog.** Alternatives weighed: a live swap (Prisma
      holds the file open), a server-side backup folder (deferred), automatic backups (refused, DF's
      decision: by hand), a native file dialog (platform-specific, untestable), checking the version
      in the file name (a name can be changed). Consequences: `prisma` is a runtime dependency;
      pre-release, every older backup is refused once the migration history is regenerated; after go-
      live a changed migration would make every backup unrestorable.
- [ ] Driven with the `arc42` skill: - chapter 7: the start command runs two processes (watchdog + Next), the backup `TODO` is
      replaced, the safety-copy folder and the staged files are named - chapter 10: scenario Q6 says what proves it (the e2e round trip, the check on every backup) - chapter 11: risk #1 is rewritten as mitigated, with the remaining risk (a backup is not made,
      or kept on the same disk); a row „Restore-Übung auf der Test-Installation" with the date left
      as `> **TODO:**` for DF's developer to fill in — a person's job, not the batch's - chapter 5 or 8 where they describe the layers or the start-up
- [ ] `arc42.py check` passes.
- [ ] CLAUDE.md's audit bullet gains: taking a backup, staging a restore, a restore swapped in,
      discarding a waiting restore. The deliberate gaps gain: checking a backup and cancelling a
      check write nothing.
- [ ] `docs/handout/betriebsanleitung.md` gains a section **„Datensicherung"** (German, the handout's
      tone): how to back up; that Safari's „Speicherort für Downloads → Bei jedem Download fragen"
      lets them choose where the file goes; what the warning on the start page means; how to check
      and restore a backup, and that the software restarts by itself; that a restore is refused
      during a session; what to do when it reports a failure. **No advice on where to keep the file**
      (DF's choice). The start instructions say the software is started with `npm start` (the
      watchdog).
- [ ] Lint passes (Prettier on markdown).

**Definition of done for all eleven** (beside `tasks/README.md`'s): both e2e engines green
(`npm run test:e2e` and `npm run test:e2e:webkit`).

## Functional Requirements

- FR-1: „Jetzt sichern" downloads a consistent copy of the register named
  `fd-backup_<YYYY-MM-DD>_<HH-MM>_v<version>.db` (Berlin time).
- FR-2: Every backup passes the integrity and migration-history check before it is handed out;
  one that fails is not handed out.
- FR-3: A backup file contains its own `backup.created` entry. The live register records the backup
  only after the browser has received the whole file.
- FR-4: Checking a backup shows its date (or „Datum unbekannt"), the number of households, the date
  of its last ended session, and the migrations applied. Checking changes nothing and logs nothing.
- FR-5: A file that is not a backup of this software, is damaged, comes from a newer version, has a
  diverging migration history, cannot be migrated, or needs a migration while the Prisma CLI is
  missing is refused at the check with its own German message, and nothing changes.
- FR-6: A restore happens only on a second, explicit button that names the backup's date, and only
  for the very file that was checked.
- FR-7: A restore is refused while a distribution session runs, and a session cannot be started or
  reopened while a restore waits for the next start.
- FR-8: A restore is swapped in at the next start, after the current register has been copied into
  `data/sicherheitskopien/`. Only the 3 newest safety copies are kept.
- FR-9: The watchdog restarts the software after a restore is staged; without it the screen asks for
  a restart by hand.
- FR-10: A failed swap is shown in Einstellungen with its reason until the waiting file is discarded
  or a later start swaps it in. A waiting file can be discarded by a button.
- FR-11: The start page warns when no backup was ever made, or when a session has ended since the
  last backup, with the days and the number of sessions since. The ending confirmation of a session
  says the same.
- FR-12: Audit entries: `backup.created`, `backup.restoreStaged`, `backup.restored`,
  `backup.restoreDiscarded`. Checking and cancelling a check write none.
- FR-13: German strings only in `src/i18n/de.ts`.

## Non-Goals

- No automatic or scheduled backup, no server-side backup folder, no copy to the cloud.
- No encryption of the backup file, and no advice on where DF keep it.
- No native save dialog; the browser's download behaviour decides where the file lands.
- No live swap of the database while the software runs.
- No restoring a backup from a newer version, and no downgrade.
- No autostart of the software at boot (a topic of its own).
- No list or management of past backups or safety copies on the screen.
- No restore drill at DF's: checking a backup is the drill there. The real restore on a test
  installation is done by DF's developer, not this batch.

## Design Considerations

- Follow `docs/guideline/ui_styling_guide.md`. The only hint that earns its place is the one-way door
  before restoring (§8). „Jetzt sichern" is the primary action, „Prüfen" secondary, the restore button
  destructive.
- The section stays last on Einstellungen, under its own `h2` „Datensicherung", as the prototype
  places it. It needs an `id` for the start page's link.
- The start-page notice sits above „Zu erledigen" and uses the existing notice components and tiers
  (`src/app/notice-tier.ts`).

## Technical Considerations

- **No schema change.** Every new record is an audit entry or a file beside the register. No
  migration in this batch.
- **The candidate and the token.** There is one candidate at a time (one workstation). The token
  binds step 2 to the file shown in step 1, so a second tab cannot slip in another file.
- **The summary reads the migrated candidate** through a Prisma client on that file, so the queries
  are the current schema's and need no raw SQL.
- **Audit `why`.** Keep the existing `key=value` style of the prototype's entries, matching
  `distribution.session.ended`.
- **e2e and the restart.** `playwright.config.ts` starts the shared servers with `next start` so a
  crash fails a spec instead of being restarted. Only the round-trip server runs under the watchdog.
- **The prototype's naming** (`DatabaseBackups`, `FileDatabaseBackups`, file names, audit keys) is
  kept unless a story says otherwise.

## Success Metrics

- DF never restore a backup without having seen its date first.
- The start page tells DF, without them looking, when a backup is due.
- The round trip passes in CI on both engines on every build.

## Open Questions

None. The decisions of 2026-12-22:

1. No automatic backup; a clear warning when one is due instead.
2. `prisma` becomes a runtime dependency and is started directly with Node, not `npx`.
3. Restore in two steps: check, then confirm with the backup's date.
4. Due means a session has ended since the last backup; with no backup ever, always shown.
5. Shown above „Zu erledigen" on the start page, and once more on the ending confirmation.
6. Sentence: „Letzte Sicherung vor N Tagen, seitdem M Ausgaben." plus a link to back up.
7. Restoring is refused while a session runs.
8. Confirmation: date, households, last session, „Alles, was danach eingegeben wurde, geht
   verloren.", a second button with the date. No typed word.
9. Writes from other tabs during the 1.5 s before the restart are accepted as lost.
10. A failed swap is shown with its reason and a „Wartende Sicherung verwerfen" button.
11. The software is started with `npm start` (the watchdog). Autostart is a later topic.
12. `.gitattributes` with `*.sql text eol=lf` now.
13. Keep the 3 newest safety copies.
14. Where backups are kept, for how long and whether encrypted is DF's choice and not addressed.
15. Audit entries for backing up and restoring: confirmed.
16. The restore drill: proved by the e2e round trip and the check on every backup; DF check a
    backup during their briefing; DF's developer does one real restore on a test installation.
