# 8. Cross-cutting concepts

_Last reviewed: 2026-10-11_

The rules that apply everywhere, so that five modules do not solve one problem five ways. Each says
what it is, why it exists, the rules that follow, and where it shows up. The "why did we choose this
over that" is [chapter 9](09-architectural-decisions.md); this chapter is "how do we do it".

## Domain model and persistence

Fifteen tables. The schema doubles as domain documentation and carries the argument for every
unusual decision in its comments.

```mermaid
erDiagram
    Customer ||--o{ HouseholdMember : "has"
    Customer ||--o{ Certificate : "has (appended)"
    Customer ||--o{ Card : "was issued"
    Customer ||--o{ DistributionRecord : "collected"
    Customer ||--o{ ReminderLog : "was reminded"
    DistributionSession ||--o{ DistributionRecord : "holds (US-34)"
    DistributionSession ||--o{ ReminderLog : "holds (US-34)"
    DistributionRecord ||--|| HandoutReceipt : "is settled by (US-35)"
    Customer ||--o| Customer : "re-registered from"
    SettingsVersion ||--o{ EggAllowanceRow : "awards (US-28)"
    CampaignReminder ||--o{ CampaignReminderTick : "ticked off (US-40)"
    Customer ||--o{ CampaignReminderTick : "has received"
    SettingsVersion {
        datetime recordedAt "indexed, NOT unique"
        int quotaN
        int pricePerGrownUpCents
        int pricePerChildCents
        int priceCapCents "nullable = no cap"
    }
    EggAllowanceRow {
        int minPersons "people of any age, unique per version"
        int eggs "whole eggs, free"
    }
    Customer {
        int id PK "the only identity"
        int customerNumber "a slot, and the week: even BLUE, odd RED"
        string firstNameFolded "search key"
        string lastNameFolded "search key"
        string status "ACTIVE BLOCKED ARCHIVED"
        int reminderCount
        boolean noteAttention "Bei der Ausgabe beachten (US-51)"
        int previousCustomerId FK "display metadata only"
    }
    Card {
        int customerNumber "the slot, and week, this card was printed under"
        int index "unique per customerNumber"
        int grownUpsAtIssue "snapshot of the printed card"
        int childrenAtIssue "snapshot of the printed card"
        string reason "FIRST_ISSUE LOST STALE_COUNTS CUSTOMER_NUMBER_CHANGED OTHER"
        datetime printedAt "null until DF tick it off; the one column written after the insert"
    }
    DistributionSession {
        datetime startedAt "by hand, never by the clock"
        datetime endedAt "null while it runs; the freeze"
        datetime discardedAt "stamped, never deleted"
        string groups "RED, BLUE or RED,BLUE"
        boolean free "chosen at the start, never changed"
    }
    DistributionRecord {
        int sessionId FK "the afternoon it belongs to, for good"
        datetime date "the instant it was recorded"
        int paidCents "the amount handed over"
        int priceCents "deliberate redundancy"
    }
    HandoutReceipt {
        int recordId FK "unique; one per hand-out, written when the session ends"
        int customerNumber "the slot held then, and with it the group"
        string firstName "not reconstructable afterwards"
        string lastName "not reconstructable afterwards"
        int grownUps "the counts as they stood then"
        int children "the counts as they stood then"
        int cardCustomerNumber "the card's own slot, not the holder's"
        int cardIndex "with the slot, the card number"
        datetime certificateValidUntil "the date on file then"
        int reminderCount "the count as it stood then"
    }
    WaitingListEntry {
        datetime addedOn "the entire place in the queue"
        datetime removedOn "stamped, never deleted"
    }
    ReminderLog {
        int sessionId FK "unique per customer, as a hand-out is"
    }
    AuditEntry {
        string what
        string changedFields "comma-joined"
        string why "no actor, ever"
    }
    CertificateType {
        string label "unique; the vocabulary, not a policy version (US-33)"
    }
    CampaignReminder {
        string name "DF's own, renamed in place"
        datetime startedAt
        datetime endedAt "null while on; at most one; never deleted"
    }
    CampaignReminderTick {
        int reminderId FK "unique with customerId; no timestamp"
        int customerId FK "no row = not yet received; deleted on switch-off"
    }
```

`WaitingListEntry` and `AuditEntry` have **no relation to `Customer`** — deliberately. An applicant
is not a customer, and an audit entry outlives whatever it describes. `CertificateType` has no
relation to anything at all: a certificate carries its type as text, so the list is read to fill a
drop-down and never joined
([ADR-019](adr/019-keep-the-certificate-type-list-out-of-the-versioned-settings-history.md)).

**The rules that follow:**

- Every foreign key targets `Customer.id`, never `customerNumber`. Confusing the two is the mistake
  the spreadsheet made — [ADR-008](adr/008-treat-a-customer-number-as-a-reusable-slot-not-an-identity.md).
  A slot is released by archiving **or by a move to another number**, and a card keeps the slot it was
  printed under either way —
  [ADR-016](adr/016-a-customer-number-may-be-changed-and-a-card-keeps-the-number-it-was-printed-with.md).
- **A household's group is not a column.** It is the parity of the number: even is BLUE, odd is RED,
  read through `groupOf(customerNumber)` at every use —
  [ADR-017](adr/017-the-customer-number-decides-the-group.md). The same applies to a card, whose group
  is the parity of the slot it was printed under. `Customer.group` and `Card.groupAtIssue` were both
  dropped, so a household and its week cannot disagree, and no query may filter or index on a group:
  SQLite has no `% 2` in a `WHERE` clause, so the parity is applied in the use case after the rows
  come back.
- Nothing computable is stored, with five argued exceptions, each carrying its argument in the
  schema comments — [ADR-007](adr/007-derive-anything-computable-rather-than-storing-it.md). Do not
  "fix" them. The distinction that decides every one of them is **derived or snapshotted**, and it
  is not "is this value stored": `Card.grownUpsAtIssue` and `HandoutReceipt`'s nine columns are
  stored because they answer a question about a _named past moment_ — what a card printed, who
  stood at the counter that afternoon — which no derivation from today's register can reach.
  Everything that answers a question about **now** is derived at the point of use, including inside
  those two snapshots: a receipt's group is `groupOf(customerNumber)` of the number it captured and
  its card number is `formatCardNumber(cardCustomerNumber, cardIndex)`, so the snapshot cannot
  disagree with itself either ([ADR-017](adr/017-the-customer-number-decides-the-group.md),
  [ADR-016](adr/016-a-customer-number-may-be-changed-and-a-card-keeps-the-number-it-was-printed-with.md)).
  The test for a sixth is the one the balance and the group both failed: a value that today's rows
  can still answer for is not a snapshot, it is a duplicate
  ([ADR-015](adr/015-derive-the-customer-balance-from-the-hand-out-history-never-store-it.md)).
- No relation carries `onDelete: Cascade`, and a nullable relation says `onDelete: Restrict` out
  loud because Prisma's default there is `SetNull` —
  [ADR-010](adr/010-never-hard-delete-a-record-archive-and-let-the-database-refuse.md).
- A household's member rows are the one set that is _replaced_ rather than appended, because no
  history of past compositions is kept — what a household was survives on the card that printed its
  counts, and, since
  [ADR-021](adr/021-capture-the-household-s-state-when-a-distribution-session-is-ended.md), on the
  receipt of every afternoon it was served at. That is the whole of the history: outside an ended
  session there is still no "as of" view of a household anywhere.
- Certificates are appended, never edited: a renewal stacks a row. The one on file is the latest by
  `recordedAt`, and the trail behind it says when each renewal was brought.
- `CertificateType` rows are the second set that is not archived but **deleted**, and on a different
  argument from the member rows: nothing references one, so removing it destroys no history and the
  records saved with that word keep showing it —
  [ADR-019](adr/019-keep-the-certificate-type-list-out-of-the-versioned-settings-history.md).
- `HandoutReceipt` rows are the **third**, on an argument of a third kind: a receipt is not history,
  it is the freeze itself. Reopening a session **deletes** its receipts and ending it again writes
  them afresh — there is no update path, and a receipt left standing would make the database refuse
  the hand-out removal a reopening exists to allow
  ([ADR-021](adr/021-capture-the-household-s-state-when-a-distribution-session-is-ended.md)).
- `CampaignReminderTick` rows are the **fourth**: a tick is a note to self, not customer data, and
  nothing points at one. Unticking deletes the row, and switching the reminder off deletes every
  tick of it in the transaction that stamps its `endedAt`; the `CampaignReminder` row is never
  deleted ([ADR-023](adr/023-delete-a-campaign-reminder-s-ticks-when-it-is-switched-off.md)).
- **A hand-out and a reminder belong to a `DistributionSession`, not to a calendar day** —
  [ADR-020](adr/020-the-distribution-session-not-the-calendar-is-what-a-hand-out-belongs-to.md).
  The FK is permanent: „once per afternoon", „the wrong group" and „still correctable" are all read
  off it. A session started by mistake is stamped `discardedAt` and filtered out of every read, so a
  third state never reaches the domain, and `endedAt` is the freeze — the one column a reopening
  ever moves back. **Everything counted across afternoons is counted over sessions too**:
  consecutive no-shows walk the ended sessions newest first, counting one whose groups include the
  household's and which holds no hand-out for them, so a cancelled week is an afternoon that never
  happened rather than one the household missed (US-36).
- **Ending a session settles what it showed.** One `HandoutReceipt` per hand-out captures the
  household as it stood at the **ending instant**: the name, the counts, the number, the card's own
  slot, the certificate date and the reminder count. Price and amount paid are not copied — they are
  on the hand-out, and a second figure is a second answer. The receipt is joined by
  `DistributionRecord.customerId`, the surrogate id, so a past afternoon can never name a household
  that was not there once its number is given away
  ([ADR-021](adr/021-capture-the-household-s-state-when-a-distribution-session-is-ended.md)).

## Time

Time is the input most rules depend on and the one most likely to make a test lie, so it is a
dependency like any other.

- **One wall-clock read in the whole codebase**: `src/infrastructure/clock.ts`. Everything else takes
  a `Clock` port. A zero-argument `new Date()` or `Date.now()` is a lint error in `domain/` and
  `application/`; `new Date(someValue)` stays legal because it transforms a value that was passed in.
- **A hand-out asks no calendar at all.** What it belongs to is the session running when it was
  recorded, so an afternoon may cross midnight without splitting
  ([ADR-020](adr/020-the-distribution-session-not-the-calendar-is-what-a-hand-out-belongs-to.md)).
- **A receipt is taken at the ending instant**, not at the hand-out's. A child who turned 13 during
  the afternoon is counted as `composition(members, endedAt)` says, which is the same divergence
  `Card.grownUpsAtIssue` already exposes against the price charged earlier — real, and not to be
  "fixed". It is observable only across Berlin midnight, which is what the boundary test for it pins
  ([ADR-021](adr/021-capture-the-household-s-state-when-a-distribution-session-is-ended.md)).
- **Two calendars, for what is left.** The **Europe/Berlin** day (`berlinDayKey`) is read by the age
  boundary alone, which counts a birthday in the zone the counter is worked in. The **UTC** day
  (`startOfUtcDay`) is read by the certificate comparison, where a stored day is midnight UTC and
  the minute is irrelevant. Both derivations are named and shared; neither is re-implemented.
- **Named boundary tests.** A time-dependent rule is tested the day before, the day of and the day
  after, plus 29 February. `turns grown-up on the 13th birthday, not the day before` is the shape.
- The e2e suite cannot inject a fake, so the clock adapter carries the `FD_FIXED_NOW_FILE` seam —
  see [chapter 7](07-deployment-view.md#configuration).

## Configuration as data

Policy is `SettingsVersion` rows, not constants — [ADR-005](adr/005-keep-business-rules-as-dated-append-only-settings-data.md).

- Versions are **append-only** and stamped `recordedAt` from the clock. Nothing is overwritten and
  nothing is deleted.
- A saved change is **in force immediately**. There is no effective-from date to pick.
- Any rule needing a value resolves it with `resolveSettingsAt(instant)` — the greatest `recordedAt`
  not after that instant. `readCurrentSettings` is the single read seam.
- Rows re-enter the domain through `createSettings`, so a hand-edited database cannot bypass an
  invariant.
- **Nothing may hard-code a price or a threshold** — not the prices per head, not the cap, not the
  quota, and not the egg counts or the household sizes that earn them. The thresholds that are _not_
  configurable are the ones that do not exist: reminders, no-shows and card losses are counted and
  never acted on, because what a count means is a staff judgement.
- `priceCapCents` is nullable rather than a `0` sentinel, because `0` is a coherent cap meaning every
  distribution is free — the two must stay distinguishable on the screen.
- **One setting is a list, and that changes three things.** The egg allowance is a staircase of
  `EggAllowanceRow` rows on the version rather than a column
  ([ADR-014](adr/014-store-the-egg-allowance-as-versioned-threshold-rows.md)), because rows are added
  and removed and DF's current three steps are a configuration rather than a fact. A list-valued
  setting differs from a numeric one in exactly three ways, and a second one should follow the same
  three:
  - **An empty list is a configuration, not an absence.** No rows means no eggs for anyone, which DF
    may legitimately choose; nothing may read it as "not yet configured".
  - **Order is part of the value, not of the screen.** `createEggRule` sorts by threshold before it
    validates, so staff type rows in whatever order they think of them and the check, the counter and
    the history all see one order.
  - **Its diff is row-by-row.** `SettingsChange` for the egg rule is the only variant without a
    `from`/`to` pair: printing two whole rules side by side is the restatement the Änderungsverlauf
    exists to avoid, so a change names the rows added, removed and moved from how many eggs to how
    many.

- **Not everything DF configure is a policy version.** The list of Nachweis-Arten is a table of its
  own, edited in place and audited on change, because nothing resolves a stored certificate type back
  through it — versioning it would append a policy version for every word added
  ([ADR-019](adr/019-keep-the-certificate-type-list-out-of-the-versioned-settings-history.md)). It is
  list-valued, so the first two rules above hold for it as they do for the egg staircase: an empty
  list is a configuration and never "not configured", and its order — ascending by folded label — is
  part of the value rather than of the screen. The third does not, because its diff is an audit entry
  naming what was added and removed rather than a `SettingsChange`. Before moving anything else out of
  the versioned history, the question is the one ADR-019 answers: does a past record have to be
  re-derivable through it?

## Money

- **Integer cents, everywhere.** `Float` and `Decimal` appear nowhere in the schema; every price
  column is `Int`. SQLite has no decimal type and a float would round a price away.
- `src/domain/money.ts` owns the type and the German formatting. `formatEuroAmount` is hand-written
  rather than `Intl`, so output is deterministic across runtimes.
- Euro text becomes whole cents in the server action, before anything leaves it. `parseEuros` throws
  `InvalidEuroAmount`.
- A distribution record stores `paidCents` — **the amount handed over**, never a flag — plus
  `priceCents`, which is what the household owed under the policy in force that day. The two differ
  whenever a household pays part of what it owes, or pays ahead, which is the case a boolean lost.
- **The balance is derived and signed.** A household's balance is `Σ (paidCents − priceCents)` over
  its own hand-outs, computed in `src/domain/distribution/balance.ts` and stored nowhere
  ([ADR-015](adr/015-derive-the-customer-balance-from-the-hand-out-history-never-store-it.md)).
  Negative means the household owes DF money, positive that they have paid ahead — and it is the one
  quantity in the system where the sign carries meaning, every other amount being a price and
  therefore never below zero.
- The sign is read in **exactly one place**: `balanceKind` names a balance `CREDIT`, `DEBT` or
  `SETTLED`, and every screen renders that answer — „+2,00 €“, „−2,00 €“, „ausgeglichen“ — instead of
  comparing to zero itself. That is what keeps the rule from being re-decided one screen at a time.
  The two amounts were once worded („Guthaben“, „Offen“) and are now signed, because at a counter one
  glyph is read faster than a word; the settled case stays a word, a signed zero reading like an
  amount that happens to be nothing. The counter tints the tile behind the figure to match
  (`BALANCE_STYLES` in `src/app/accents.ts`), and the sign is what keeps that colour from carrying
  meaning on its own (US-03.4).
- **That form is the rule for every directed amount, not a fact about the balance.** Anything that
  can run two ways is written „+2,00 €“ / „−2,00 €“ through one helper, `signedAmount` in
  `src/i18n/de.ts`, with the zero case as a word. The second such quantity is how a payment stood
  against what was asked for it, on the record's hand-out history — „−2,00 €“ short, „+2,00 €“ over,
  „genau“ exact, replacing „2,00 € offen“ and „2,00 € zu viel“. A third goes through the same helper.
- What to collect today is `max(0, priceCents − balance)`: a debt raises it, a credit lowers it, and
  it never goes below zero because credit is never paid out in cash. The **Maximalpreis caps the
  price, not the amount asked for** — an old debt is added on top of a capped price and is not itself
  capped.
- **A free session charges nothing, and only the session says so.** Each hand-out at it stores price
  0 and paid 0, and a non-zero payment is refused; `free` lives on `DistributionSession` alone and
  reaches a hand-out by a join. Because a stored 0 against an old debt would replay as a short
  payment, `replayPayments` asks 0 of a free hand-out — the balance itself needs no special case
  ([ADR-025](adr/025-a-free-distribution-session-charges-nothing-and-only-the-session-says-it-is-free.md)).

## Errors and feedback

- Every failure is a **typed domain error** from `src/domain/errors.ts`, carrying the values that
  made it fail so the screen can name concrete numbers. No bare `throw new Error("…")`.
- `DomainErrorCode` is a **closed union**. `src/app/notice-tier.ts` maps it to a notice tier as an
  exhaustive `Record`, not a `switch` with a default, so a new code fails the build until somebody
  decides what it means.
- Three tiers: **success** (green), **refusal** (amber — the system worked and the answer is no) and
  **error** (red — something went wrong). The tier is decided from the _code_, never from the German
  sentence: a sentence is the thing most likely to be reworded, and a tier read back out of one
  changes when somebody fixes a comma.
- One screen shows **one answer at a time** — the last thing asked, nothing older — while leaving
  each notice beside the button that produced it (`notice-board.tsx`).

## Audit

Append-only entries recording _what_, _when_ and _why_ — **never who**, because there is no login to
tell its volunteers apart — [ADR-006](adr/006-record-what-when-and-why-in-the-audit-log-never-who.md).

- Required on every state change: archive, block, unblock, number change, card reissue, note edit,
  switching „Bei der Ausgabe beachten" on or off (US-51), policy edit, a change to the list of
  Nachweis-Arten, **ending and reopening a distribution session**, ticking a card off as printed and
  taking that back
  ([ADR-022](adr/022-record-when-a-card-was-printed-on-the-card-row.md)), switching a campaign
  reminder on, renaming it and switching it off; taking a backup, staging a restore, a restore
  swapped in and discarding a waiting one. Skipping one is a defect, not an omission.
- **A session is written to the log only when it ends**, in one entry carrying both instants, the
  groups it served and whether it was free. Starting writes nothing, because an entry at the start would show a session that
  began and never ended; a session discarded while empty writes nothing either, so DF get no
  paperwork for a misclick
  ([ADR-020](adr/020-the-distribution-session-not-the-calendar-is-what-a-hand-out-belongs-to.md)).
- **Ticking a household off a campaign reminder writes nothing**, and neither does taking the tick
  back — the second deliberate gap. A tick changes no entitlement, no money and no record DF are
  accountable for, and some 240 entries a campaign would bury the ones that matter; switching off
  names the number of ticks it deleted instead
  ([ADR-024](adr/024-do-not-audit-the-individual-campaign-reminder-tick.md)).
- **A backup's entries land in more than one register.** `backup.created` is written into the
  backup file itself before it leaves, so a restored register knows when it was taken, and into the
  live register only once the browser has the whole file. `backup.restored` goes into the register
  that was swapped in, the only one still in force; `backup.restoreStaged` stays behind in the one
  it replaced, and survives in its safety copy. A swap that failed is noted in a file beside the
  register instead (`fd.db.restore-failed`), since the register an entry would go into is the one
  that could not be replaced. **Checking a backup and cancelling a check write nothing** — the third
  deliberate gap: neither changes the register
  ([ADR-026](adr/026-back-up-by-download-and-restore-by-a-checked-swap-at-the-next-start.md)).
- The _why_ is **mandatory** where the judgement is the record (block, archive) and optional where
  the changed fields already say it (a settings edit).
- `changedFields` is a comma-joined string because SQLite has no array type; it is only read back for
  display.

## Concurrency and consistency

At this many users the interesting concurrency is not load — it is two people doing the same thing at
once, and the answer is always the same: **the database settles it, not a read-then-write guard.**

| Invariant                                      | Constraint                                                                                |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------- |
| One non-archived household per customer number | Partial unique index over `status <> 'ARCHIVED'`, hand-written — Prisma cannot express it |
| Exactly one valid card per household           | `@@unique([customerId, index])` — validity _is_ holding the highest index                 |
| A card number is never handed out twice        | `@@unique([customerNumber, index])`                                                       |
| One hand-out per household per session         | `@@unique([customerId, sessionId])`                                                       |
| One reminder per household per session         | `@@unique([customerId, sessionId])` on `ReminderLog`                                      |
| At most one distribution session running       | Partial unique index on an _expression_, hand-written — `one_running_session`             |
| At most one campaign reminder switched on      | The same shape, hand-written — `one_active_campaign_reminder`                             |
| One tick per household per campaign reminder   | `@@unique([reminderId, customerId])` on `CampaignReminderTick`                            |

Each domain rule exists as well, because a use case that refuses early gives a better message. But
the constraint is the authority, and every adapter translates Prisma's `P2002` into the matching
typed error — `card-repository.ts` even works out _which_ of its two unique indexes fired by matching
the column list, because the two demand different recoveries. The two expression indexes are matched
differently: a partial index on an expression has no column to report, so `P2002` names the
**index**, and `distribution-session-repository.ts` matches `one_running_session` by name and
re-reads the row that won in order to name it (`campaign-reminder-repository.ts` does the same for
its own). A tick colliding with its own unique index is success, not an error: the household is
ticked either way.

Writes that must not half-happen are single transactions: a whole registration, a certificate renewal
with its reminder-count reset, a reminder entry with the incremented count, a campaign reminder
switched off with its ticks deleted.

## Internationalisation

- **Identifiers English, UI strings German**, and German only in `src/i18n/de.ts`. No German literal
  may appear in a component. The one exception is `scripts/`: the watchdog and the launcher speak
  before there is a build, so their sentences lie beside them, the launcher's in
  `scripts/launch/messages.mjs`.
- `src/i18n/format.ts` holds the date and time formatting: `germanDate` formats in UTC (dates are
  days stored at midnight UTC), `germanTime` in Europe/Berlin (a hand-out is an instant). The split
  mirrors the two calendars above.
- **Emphasis inside a sentence is the dictionary's, not a component's.** An entry that needs a
  fragment set in bold returns `Segment[]` (`{ text, strong? }`) instead of a string, and
  `app/notice.tsx`'s `Sentence` renders it; `plain()` flattens it back for a test. The words, their
  order and their punctuation therefore stay in one file — a component assembling German from pieces
  would be the rule above broken in a way no lint rule can see. Used by the two sentences a customer
  number change produces, and nowhere else.

## Testing strategy

| Layer             | Approach                                                                         |
| ----------------- | -------------------------------------------------------------------------------- |
| `domain/`         | Strict TDD, red → green → refactor. The invariant-breaking test is written first |
| `application/`    | TDD against hand-written fakes. Fakes over mocking libraries                     |
| `infrastructure/` | Test-after, thin integration tests against a throwaway SQLite file               |
| `app/`            | Covered by Playwright. Logic here is a smell — push it down                      |

- **Coverage is gated at 100 % on `src/domain` and `src/application` only.** That number is a
  _consequence_ of TDD on pure logic, not a target — chased into UI and infrastructure it invites
  low-value tests. It is deliberately not collected there.
- One named test per business rule, named after the **rule** rather than the function.
- **Synthetic data only** (Faker). Never a real name, address or certificate in a fixture.
- Playwright exists because some things no unit test can see: a `"use server"` module exporting a
  non-function builds cleanly and fails at page load, and _an absence is not observable from within_
  — a spec that proves nothing was written snapshots the register either side of the read. It runs
  serially (`workers: 1`, `fullyParallel: false`) because a flaky gate is worth less than a slow one.
- The demo seed writes **through the real use cases**, never through Prisma, so the fixture cannot
  drift from the rules and cannot teach a maintainer that impossible states are possible.

## UI conventions

The UI standard is [`docs/guideline/ui_styling_guide.md`](../guideline/ui_styling_guide.md), and it stays there: it is a
standing rulebook for building screens rather than architecture documentation, and a second copy here
would recreate exactly the duplication that guide was consolidated to remove. What is architectural
about it:

- **Colour never carries meaning alone.** DF share one machine under variable hall lighting, so a
  colour-only distinction is one only some staff can make. A meaning gets one colour application-wide,
  registered once in `src/app/accents.ts`, and the word always accompanies the tint.
- **A glyph carries no meaning alone either.** The same argument one step on: an icon repeats what
  the words say, or names a control among identical ones, and where it replaces a label it keeps that
  label as `aria-label` off the same dictionary key. One glyph means one thing application-wide,
  registered in the guide's §12 as colours are registered in `accents.ts`. The library is
  `lucide-react` and changing it is an ADR, not a preference: a second icon set puts two drawing grids
  on one screen, and four shadcn primitives already render lucide glyphs structurally.
- **UI work is driven with the `playwright-cli` skill**, not only tested with it — the accessibility
  snapshot shows what the markup _means_ and a screenshot does not. This became a rule after a
  shadcn primitive swapped a semantic element for a `div` and passed both a green suite and a
  correct-looking screenshot.
- The root layout **reads no data**, because a fetch there would make every route in the application
  dynamic.

---

Previous: [7. Deployment view](07-deployment-view.md) · Next: [9. Architectural decisions](09-architectural-decisions.md)
