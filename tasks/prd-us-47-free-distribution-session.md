# PRD: Free distribution session — „Kostenlose Ausgabe" (US-47)

> **Source:** a request from DF, refined with DF's developer over three rounds on 2026-12-21. All 18
> points were settled in that conversation (see §Open Questions, which records the decisions). The
> working notes are `local_only/free-handout/requirement.md` and its German twin; they are not
> checked in, so this PRD is the record. Run as a Ralph batch:
> `scripts/ralph/prds/45-us-47-free-distribution-session.json`.

## Introduction

Now and then DF hold a distribution at which **no money is taken** — a special campaign, for
instance. Today the software has no way to say so: every hand-out is recorded at the price the
settings set, so a free afternoon either leaves every household with a debt or has staff typing
the price in as paid money that was never handed over.

This story adds one opt-in choice to **starting** a distribution session: **„Kostenlose Ausgabe"**.
A free session is a property of the **session**, fixed at the start for its whole life. In it every
hand-out is recorded with **price 0 €** and **paid 0 €**, the payment field is disabled, and the
session says it was free wherever a session is named. In every other respect — groups, blocks,
certificates, eggs, reminders, the receipt, no-shows, „already served" — it is an ordinary session.

### Where things stand today

- A session is started by hand and serves RED, BLUE or both (US-34); at most one runs at a time
  (`DistributionSessionAlreadyRunning`). Starting writes no audit entry (ADR-020); ending writes
  one (`distribution.session.ended`).
- Every hand-out stores `priceCents` (what the settings in force set for the household) and
  `paidCents` (what was handed over) (US-05, US-29).
- The balance is `Σ (paid − price)`, derived at every read and never stored (ADR-015). What the
  counter **asks for** is `amountToPay(price, balance)` = `max(0, price − balance)`, so an old debt
  is collected on top of the price (`src/domain/distribution/balance.ts`).
- A household's history (`/kunden/[id]`) is replayed by `replayPayments`, which re-derives the
  asked amount of each past row from the balance before it and names the payment's standing
  (`SHORT` / `EXACT` / `OVER`).
- An afternoon is summed up as „N Haushalte versorgt, X € eingenommen" in three places: the
  confirmation on ending, „Letzte Ausgabe" on `/ausgabe` between afternoons, and the session detail
  `/ausgabetermine/[id]`. The overview `/ausgabetermine` has a „Summe" column (US-37).

## Goals

- A staff member can start a session as free with one checkbox, and cannot change that afterwards.
- In a free session nothing about money can be recorded: price 0 €, paid 0 €, field disabled.
- A free session leaves every household's balance exactly where it was, and a household's history
  reads a free hand-out as „kostenlos", paid 0,00 €, „genau" — never as a short payment.
- Anyone reading a session — at the counter, in the overview, in the detail, in a household's
  history, in the audit log — can tell it was free, in words, never by colour alone.

## User Stories

### US-47.1: The domain knows a free session and what it charges

**Description:** As a developer, I need the session to carry whether it is free and the money rules
to answer for it, so no screen and no use case decides „free" on its own.

**Acceptance Criteria:**

- [ ] `DistributionSession` (`src/domain/distribution/session.ts`) gains `readonly free: boolean`.
- [ ] A pure function names what a session charges, e.g. `priceInSession(session, priceCents)`
      returning `0` for a free session and `priceCents` otherwise. Every place that stores or shows
      a price for a hand-out goes through it (US-47.3, US-47.4).
- [ ] `replayPayments` (`src/domain/distribution/balance.ts`) treats a hand-out from a free session
      as asked **0**: its `askedCents` is `0`, its standing `EXACT` (paid 0 against asked 0), and its
      `balanceAfter` equals the balance before — **also for a household that carried a debt**.
      Today `amountToPay(0, −300)` would read 3,00 € asked and `SHORT`; that is the bug this
      criterion prevents. The record type the replay reads gains the flag it needs (e.g.
      `free: boolean` on the replayed record, or on `PaidRecord`) — **read off the session, never
      stored on the hand-out** (see Technical Considerations).
- [ ] `askedForRecord` returns `0` for a hand-out from a free session (it is built on
      `replayPayments`, so this should follow; a test says so).
- [ ] `balanceOf` is **unchanged**: a free hand-out is `0 − 0` and moves nothing. A test states that
      a household owing 3,00 € still owes 3,00 € after a free hand-out.
- [ ] A new typed error in `src/domain/errors.ts`, e.g. `PaymentInFreeSession(paidCents)`, for an
      attempt to record or correct a non-zero payment in a free session.
- [ ] Strict TDD, invariant-breaking test first, one named test per rule, e.g.
      `asks nothing at a free session even of a household in debt`,
      `leaves the balance where it was after a free hand-out`,
      `charges the settings' price at an ordinary session and nothing at a free one`.
- [ ] `npm run test:coverage` passes (domain stays at 100%); typecheck and lint pass.

### US-47.2: The session row stores „free"; hand-outs read it off their session

**Description:** As a developer, I need „free" persisted on the session and visible to every reader
of a hand-out, so the history can be replayed correctly a year later.

**Acceptance Criteria:**

- [ ] `prisma/schema.prisma`: `DistributionSession` gains `free Boolean @default(false)` with a
      `///` doc line saying it is chosen at the start and never changed (US-47).
- [ ] **Migration:** follow CLAUDE.md §Database migrations. Still pre-release (confirmed
      2026-12-21), so delete `prisma/migrations/`, regenerate with
      `npx prisma migrate dev --name init`, keep any hand-written SQL the regenerated `init` would
      drop — the three partial unique indexes
      `Customer_customerNumber_onRegister_key`, `one_running_session` and
      `one_active_campaign_reminder` at the end of the current `init`, with their comments — then
      `npm run db:reset`.
- [ ] `DistributionSessionRepository.start` (`src/application/ports.ts`) takes the flag, e.g.
      `start(groups, free, at)` or an options object; the port doc says it is never changed after.
      No port method changes it — there is deliberately no `setFree`.
- [ ] Every session read (`findRunning`, `lastEnded`, `listEnded`, `findById`) returns `free`.
- [ ] Every hand-out read that the balance replay or a summary uses (at least
      `DistributionRecordRepository.listForCustomer`, `listForSession`, `findById`) carries the
      session's flag on each record, read by a join on the session row — **no column on
      `DistributionRecord`**. Shape suggestion in Technical Considerations.
- [ ] `summariseBySession` (or whatever the overview reads) lets the overview tell a free session
      from an ordinary one — either by carrying `free` or by the overview reading it off the session.
- [ ] Reopening (`reopen`) and discarding leave `free` untouched.
- [ ] Every hand-written fake in `src/application/**` tests gains the flag so the suite compiles.
- [ ] Thin integration tests against a throwaway SQLite file: a session started free reads back
      free after end and reopen; a hand-out read back from a free session carries `free: true`, one
      from an ordinary session `free: false`.
- [ ] `src/infrastructure/prisma/schema.test.ts` still passes (no cascade introduced).
- [ ] Typecheck, lint and `npm run test:coverage` pass.

### US-47.3: Starting, recording, correcting and ending honour a free session

**Description:** As a staff member, I want the software itself — not only the screen — to refuse
money in a free session, so no amount can slip into the record by any route.

**Acceptance Criteria:**

- [ ] `startDistributionSession` input gains `free: boolean` (required — the form always sends it)
      and passes it to the store. Still **no audit entry on starting** (ADR-020). The order of the
      existing guards is unchanged.
- [ ] `recordAttendance` in a free session stores `priceCents: 0` and `paidCents: 0`. An omitted
      `paidCents` means 0. An explicit `paidCents` other than 0 is refused with
      `PaymentInFreeSession` and nothing is written. `OverpaymentNotConfirmed` cannot arise. The
      eligibility guards and their order are unchanged; the payment guard stays last.
- [ ] `recordAttendance` in an ordinary session is **unchanged** (existing tests stay green as
      they are).
- [ ] `correctAttendance` with `SET_PAYMENT` on a hand-out from a free session refuses any amount
      other than 0 with `PaymentInFreeSession`; `REMOVE` works as today, including after a
      reopening. The check reads the flag of the **record's own session** (already loaded for
      `canCorrect`), never the running one.
- [ ] `endDistributionSession`'s audit entry states the session was free: `free` joins the
      entry's `changedFields` and its `why` gains `free=true` / `free=false`, in the existing
      `key=value` style. The receipt freeze is unchanged.
- [ ] `reopenDistributionSession` and `discardDistributionSession` are unchanged; a reopened free
      session is still free.
- [ ] TDD against hand-written fakes, one named test per rule, e.g.
      `records a free hand-out at nothing, whatever the settings say`,
      `refuses a payment at a free session`, `refuses to correct a free hand-out to an amount`,
      `still removes a hand-out at a reopened free session`,
      `states on the ending entry that the session was free`,
      `writes nothing to the log on starting a free session`.
- [ ] `npm run test:coverage` passes (application stays at 100%); typecheck and lint pass.

### US-47.4: The reads tell every screen that a session is free

**Description:** As a developer building the screens, I need each read model to say „free" and to
state the price and amount to pay the screen must show, so no component decides it.

**Acceptance Criteria:**

- [ ] `lookupCustomer` (`src/application/customers/lookup-customer.ts`) in a free session returns
      `priceCents: 0` and `amountToPayCents: 0`; `balanceCents` is the balance **as always** (not
      zeroed). Eggs and the grown-up/children counts are unchanged. A hand-out already recorded at
      this session reports `askedCents: 0`.
- [ ] The read model behind the counter screen (`read-distribution-session-state.ts` or whatever
      feeds `/ausgabe`) exposes the running session's `free`.
- [ ] `readCustomer`'s history (`src/application/customers/read-customer.ts`) carries per row
      whether it was free, so the screen can render „kostenlos" (the replay already gives asked 0 /
      `EXACT` from US-47.1).
- [ ] `listDistributionSessions` rows (including the running one at the top) and
      `readDistributionSession` carry `free`.
- [ ] The „Letzte Ausgabe" panel's data on `/ausgabe` carries the ended session's `free`.
- [ ] Reads stay reads: no audit entry.
- [ ] Tests first against fakes, e.g. `quotes nothing at a free session but keeps the debt in view`,
      `marks a free session in the list of afternoons`.
- [ ] `npm run test:coverage` passes; typecheck and lint pass.

### US-47.5: „Kostenlose Ausgabe" on the start form

**Description:** As a staff member starting the afternoon, I want to tick „Kostenlose Ausgabe" so the
whole session takes no money.

**Acceptance Criteria:**

- [ ] The start form on `/ausgabe` gets one checkbox **„Kostenlose Ausgabe"**, **unticked by
      default** — also after a previous free session (no proposal from history, unlike the groups).
- [ ] It carries the hint **„Es wird kein Geld erfasst. Lässt sich nach dem Start nicht mehr
      ändern."**, joined to the checkbox with `aria-describedby`. That hint names a one-way door,
      which is what earns it its place (`ui_styling_guide.md` §8). No other hint, no confirmation
      dialog.
- [ ] The server action validates the field with Zod (absent = false) and passes it to
      `startDistributionSession`. Group choice and every error message are unchanged.
- [ ] Strings only in `src/i18n/de.ts` (under `de.distribution.session.start`).
- [ ] A real `<label>` for the checkbox; reachable and toggleable by keyboard.
- [ ] e2e: a session started with the box ticked is free (the counter header says so, US-47.6); one
      started without it is ordinary.
- [ ] Looked at with the `playwright-cli` skill (accessibility snapshot and screenshot),
      `ui_styling_guide.md` §11.
- [ ] Typecheck and lint pass.

### US-47.6: The counter takes no money in a free session

**Description:** As a staff member at the counter, I want to see that today is free and be unable to
enter an amount, so I neither ask for money nor record any.

**Acceptance Criteria:**

- [ ] While a free session runs, the **header of the counter screen** states **„Kostenlose
      Ausgabe"** as text beside the group badges (not colour alone, not an icon alone; if an icon is
      added it follows CLAUDE.md's icon rule and `ui_styling_guide.md` §12). The running-session
      panel on the start page `/` says it too.
- [ ] The price reads **0,00 €**. The regular price appears **nowhere** — not struck through, not in
      a tooltip.
- [ ] The payment field shows **0,00 €** and is **disabled** (greyed out, `disabled` attribute), also
      for a household with a debt. The record button still works and records the hand-out.
- [ ] The balance is shown **as always** with no extra sentence about the debt.
- [ ] The overpayment question cannot appear.
- [ ] Eggs and the household's counts are shown as always.
- [ ] Correcting a hand-out made at a free session (including after a reopening): the amount field
      stays disabled at 0,00 €; **removing** the hand-out works as today.
- [ ] An ordinary session's counter is visibly unchanged.
- [ ] e2e (counter spec), in one page load where a write is followed by a second panel: start free →
      look up a household with a debt → price 0,00 €, field disabled with 0,00 €, balance unchanged
      → record → the household's row in the session list shows served and the balance is still the
      old debt; correct → field still disabled; remove → works.
- [ ] Looked at with the `playwright-cli` skill. Both engines green.
- [ ] Typecheck and lint pass.

### US-47.7: Summaries and the session overview say „kostenlose Ausgabe"

**Description:** As DF reading back an afternoon, I want a free session summed up as free rather than
as „0,00 € eingenommen", so it does not read like a day nobody paid.

**Acceptance Criteria:**

- [ ] Wherever „N Haushalte versorgt, X € eingenommen." stands today, a free session reads
      **„N Haushalte versorgt, kostenlose Ausgabe."**: the confirmation on ending
      (`de.distribution.session.end.confirm`), „Letzte Ausgabe" on `/ausgabe`
      (`…session.last.summary`) and the session detail (`…pastSessions.detail.summary`). One
      shared helper beside `servedAndTook` in `de.ts`, so the three cannot drift.
- [ ] In the overview `/ausgabetermine` the „Summe" cell of a free session reads **„kostenlos"**
      instead of „0,00 €" — for the running one at the top too. That word is the overview's marker;
      no extra badge.
- [ ] On the detail `/ausgabetermine/[id]` the summary sentence is the marker; the per-household
      „Gezahlt" column shows 0,00 € as stored.
- [ ] Ordinary sessions read exactly as today.
- [ ] e2e: end a free session → the confirmation, then „Letzte Ausgabe", then the overview row and
      the detail all say free.
- [ ] Looked at with the `playwright-cli` skill. Typecheck and lint pass.

### US-47.8: A household's history reads a free hand-out as „kostenlos"

**Description:** As a staff member reading a household's record, I want a free hand-out to read as
free and settled, not as a short payment.

**Acceptance Criteria:**

- [ ] On `/kunden/[id]`, the history row of a hand-out from a free session shows **„kostenlos"** in
      „Gefordert", **0,00 €** in „Gezahlt", standing **„genau"**, and the balance after equals the
      balance before.
- [ ] A household with a debt that was served at a free session still shows that debt as the
      current balance, and its free row does **not** read „−X,00 €".
- [ ] „Preis" (where the history shows it) reads 0,00 € as stored.
- [ ] e2e: household with a debt, served at a free session → history row as above, balance unchanged.
- [ ] Looked at with the `playwright-cli` skill. Typecheck and lint pass.

### US-47.9: Handout, ADR and architecture record

**Description:** As DF and as the next developer, I want the printed handout and the architecture
record to say what a free session is.

**Acceptance Criteria:**

- [ ] `docs/handout/betriebsanleitung.md` §„Die Ausgabe starten und beenden" gains a short paragraph
      (German, the handout's tone): when to tick **Kostenlose Ausgabe**, that it cannot be changed
      after the start (discard and start again while nobody is served), and that no money — also no
      old debt — is collected that day; the balance stays as it is and is settled at the next
      ordinary session. The sentence about the ending naming „wie viel Geld eingenommen wurde" is
      adjusted for a free session.
- [ ] An ADR via the `record-adr` skill (next number, ADR-025): **a free session stores price 0 and
      paid 0 on each hand-out, and „free" on the session only**. Alternatives weighed: storing the
      regular price with paid = price (would fake income), storing the regular price with a
      per-record waiver (a second source of truth beside the session flag), a per-household „free"
      (refused, DF decision 2). Consequence: the regular price of a free afternoon is derivable from
      the date and the settings history, not stored; `replayPayments` must know the flag.
- [ ] The ADR appears in the chapter 9 decision log; any arc42 chapter that describes the session,
      the hand-out's price or the balance replay (check 05, 06, 08) is updated, driven with the
      `arc42` skill. `arc42.py check` passes.
- [ ] The CLAUDE.md audit bullet („ending or reopening a distribution session") stays true; if the
      ADR changes what CLAUDE.md states about stored prices, update it in the same PR.
- [ ] Lint passes (Prettier on markdown).

**Definition of done for all nine** (beside `tasks/README.md`'s): both e2e engines green
(`npm run test:e2e` and `npm run test:e2e:webkit`).

## Functional Requirements

- FR-1: The start form offers a checkbox „Kostenlose Ausgabe", unticked by default, with the hint
  „Es wird kein Geld erfasst. Lässt sich nach dem Start nicht mehr ändern." No confirmation dialog.
- FR-2: „Free" is stored on the distribution session at the start and never changed by any use
  case — not by reopening, not by correcting. A mistake is discarded (while nothing is recorded)
  and started again.
- FR-3: At most one session runs at a time, free or not (unchanged).
- FR-4: Every hand-out recorded in a free session stores `priceCents = 0` and `paidCents = 0`. The
  regular price is not stored anywhere.
- FR-5: Recording or correcting a hand-out of a free session with any amount other than 0 is refused
  by the application layer with a typed domain error, whatever the screen sends.
- FR-6: Removing a hand-out of a free session works as for any session while that session runs
  (including after a reopening).
- FR-7: A household's balance is unaffected by a free hand-out; the balance stays visible at the
  counter and in the record, with no extra sentence.
- FR-8: The replayed history asks 0 of a free hand-out, names it `EXACT`, and leaves the running
  balance unchanged — irrespective of the balance before.
- FR-9: Groups, blocks, certificates, verdicts, eggs, counts, reminders, receipts, no-shows,
  „already served" and „Letzte Ausgabe" on `/kunden` (US-45) behave exactly as in an ordinary
  session.
- FR-10: The counter header (and the running-session panel on `/`) states „Kostenlose Ausgabe" as
  text while a free session runs. The price reads 0,00 €; the payment field shows 0,00 € and is
  disabled.
- FR-11: The three session summaries read „N Haushalte versorgt, kostenlose Ausgabe." for a free
  session; the overview's „Summe" reads „kostenlos".
- FR-12: A household's history shows „kostenlos" under „Gefordert" for a free hand-out.
- FR-13: Starting a session writes no audit entry (ADR-020, unchanged). The `distribution.session.ended`
  entry records whether the session was free.
- FR-14: German strings only in `src/i18n/de.ts`.

## Non-Goals

- No occasion or name field for a free session, and no link to the campaign reminder (US-40).
- No per-household „free" and no partial discount — a session is entirely free or entirely ordinary.
- No changing „free" after the start, and no confirmation dialog on starting.
- No settling of an old debt at a free session, and no extra hint about the debt at the counter.
- No struck-through or otherwise shown regular price, and no stored regular price.
- No change to eggs, counts, eligibility or the receipt freeze.
- No new report of „what the free afternoon would have cost".

## Design Considerations

- Follow `docs/guideline/ui_styling_guide.md`: the hint passes the §8 test (a one-way door); the
  header marker is text, never colour alone; a disabled field uses the existing disabled styling of
  the payment field in `src/app/ausgabe/serve-form.tsx` (`disabled:` classes already there).
- The header marker sits with `SessionGroupBadges` (`src/app/ausgabe/session-group-badges.tsx`),
  which both `/ausgabe` and `/` use — extending it (or placing a sibling beside it) keeps the two
  places in step.
- The overview's „kostenlos" replaces the number in the same cell, right-aligned like it, so the
  column does not change width.

## Technical Considerations

- **Derive, don't store.** „Free" is a fact about the session, chosen by a person — it is stored
  once, on `DistributionSession`. It is **not** copied onto `DistributionRecord`: a hand-out's
  reads join the session row and carry the flag. A second copy would be the two-sources-of-truth
  fault CLAUDE.md refuses.
- **Reading the flag with a record.** Suggested: the read type returned by
  `DistributionRecordRepository` (`DistributionRecord`) gains `readonly free: boolean`, documented on
  the port as „the flag of the session the hand-out belongs to"; `NewDistributionRecord` does not
  carry it. The Prisma adapter reads it via `include: { session: { select: { free: true } } }` or a
  select. If this widening makes the domain's `PaidRecord` and `replayPayments` signatures awkward,
  give `replayPayments` the minimal shape it needs (`PaidRecord & { date: Date; free: boolean }`).
- **Price at the counter.** `describeAllowance` still computes eggs and counts from the settings;
  only the money is overridden by the session through the US-47.1 function, in the use case — never
  in a component.
- **Audit.** `ENDED_FIELDS` in `end-distribution-session.ts` gains `"free"`; `why` appends
  `free=true|false`.
- **Migration.** CLAUDE.md §Database migrations decides between regenerating and appending. DF's
  developer confirmed on 2026-12-21 that DF hold no real data yet, so the migration is regenerated.
  When regenerating, the three hand-written partial unique indexes at the end of the current `init`
  migration (marked „hand-written") must be carried over verbatim.
- **Fakes.** Every hand-written `DistributionSessionRepository` and `DistributionRecordRepository`
  fake gains the flag; expect a wide but mechanical compile fix in US-47.2.
- **e2e fixtures.** Sessions are started through the UI or the existing e2e helpers; a helper that
  starts a session may need a `free` option.

## Success Metrics

- DF can hold a free afternoon without typing a single amount and without any household's balance
  moving.
- No free hand-out reads as `SHORT` in any household's history.
- A past session's freeness is readable from the overview row alone.

## Open Questions

None. The 18 decisions of 2026-12-21:

1. Balance unchanged; payment field fully disabled, also for an old debt; balance stays visible.
2. Store price 0 €, paid 0 €; „free" is a property of the session; no regular price alongside.
3. Decided only at the start; fixed afterwards, after a reopening too; a mistake is discarded and
   started again.
4. Just the checkbox — no occasion field, no link to the campaign reminder (US-40).
5. Visible in the counter header, overview and detail of past sessions, a household's history.
6. An ordinary session in every respect except money.
7. Who may be served: unchanged.
8. Audit: nothing on starting; the entry on ending states „free".
9. At most one running session.
10. Summary „N Haushalte versorgt, kostenlose Ausgabe."; overview „Summe": „kostenlos".
11. Counter price 0,00 € only, no struck-through regular price.
12. Eggs and counts unchanged.
13. Correcting as today; the amount field stays disabled.
14. Hint „Es wird kein Geld erfasst. Lässt sich nach dem Start nicht mehr ändern."; no dialog.
15. Confirmation on ending: same wording as 10.
16. Handout gets a short paragraph on starting a session.
17. History „Gefordert": „kostenlos", paid 0,00 €, standing „genau"; asked is 0, not price plus
    earlier debt.
18. Debt at the counter: balance as always, no extra sentence.

Interpretation recorded here rather than asked: point 5's „marker in the overview and detail" is
met by the „kostenlos" Summe cell (overview) and the summary sentence (detail) from point 10 — no
separate badge.
