# 6. Runtime view

_Last reviewed: 2026-09-20_

Four scenarios, chosen for what they reveal rather than for how easily they draw. Participants are
named as in [chapter 5](05-building-block-view.md). The failure paths are the point — they are where
the architecture actually lives.

## Scenario 1 — serving a household at the counter

**Intention:** a staff member has a card number in front of them and must answer one question: may
this household collect at the session under way, and what do they hand over?

```mermaid
sequenceDiagram
    actor Staff
    participant Page as /ausgabe
    participant Lookup as lookupCustomer
    participant Verdict as evaluateAtCounter
    participant Allow as describeAllowance
    participant Balance as balance.ts
    participant Repo as CustomerRepository
    participant Record as recordAttendance
    participant DB as SQLite

    Staff->>Page: types "12k1"
    Page->>Lookup: parse the query, resolve the household
    Lookup->>Repo: findByCustomerNumber
    Repo->>DB: SELECT
    Lookup->>Verdict: status, group vs the session's groups,<br/>card index, this session's record, certificate
    Verdict-->>Lookup: exactly one verdict
    Lookup->>Allow: composition + settings in force now
    Allow-->>Lookup: counts, price (capped), eggs
    Lookup->>Balance: the household's hand-outs, read once
    Balance-->>Lookup: balance, amount to pay, the settled history
    Lookup-->>Page: verdict + everything beneath it
    Page-->>Staff: one banner, counts, balance,<br/>amount to pay pre-filled in the field

    Staff->>Record: confirms the amount, or overwrites it
    Record->>Verdict: re-evaluates — the screen is not the only caller
    Record->>Balance: re-derives the amount to pay from the history
    alt more was handed over than was asked for
        Record-->>Staff: OverpaymentNotConfirmed — asks once, writes nothing
        Staff->>Record: submits again, overpayment confirmed
    end
    Record->>DB: INSERT (customerId, sessionId, paidCents, priceCents)
    DB-->>Record: OK
    Record->>DB: append audit entry distribution.recorded
    Record-->>Page: redirect /ausgabe?erfasst=<Kundennummer>
    Page-->>Staff: the counter, empty again — and one line<br/>naming who was just booked
```

**What it shows.** The verdict is produced in one pure function with a fixed precedence chain, not
assembled from conditions in JSX. Its `statementFor` ends in a `never`-typed default branch, so a
ninth verdict is a compile error until the counter renders it — no answer can ever be a blank banner.
The price stored on the record is the same one the staff member saw, because both come from
`describeAllowance` reading the clock once.

**Money is an amount, not a flag.** The counter does not ask whether the household paid; it shows
what they owe — the afternoon's price offset by their balance — and collects the amount actually
handed over. Both the balance and the amount to pay are derived from the hand-outs the use case has
already loaded ([ADR-015](adr/015-derive-the-customer-balance-from-the-hand-out-history-never-store-it.md)),
so the counter issues no second query for them. The field arrives pre-filled with the amount to pay
and is normally just confirmed; a staff member may overwrite it with less (a part payment) or with
more (paying ahead), and what is stored is what was handed over. At a **free** session the price
and the amount to pay are 0, the field is disabled at 0,00 € even for a household in debt, and
`recordAttendance` refuses any other amount with `PaymentInFreeSession` — the screen is not the only
caller ([ADR-025](adr/025-a-free-distribution-session-charges-nothing-and-only-the-session-says-it-is-free.md)).

**A recorded hand-out clears the screen.** Only a _successful_ write navigates: the action
revalidates and redirects to the counter's initial state, handing the household's **customer
number** — and nothing else — to the confirmation the page states at the top. The name, the amount
and the time are read back through `lookupCustomer` on the way in, so the sentence cannot go on
stating a hand-out another tab has since corrected, and a number with no hand-out in this session
is silent rather than an error. The rising group tally is the standing evidence the write landed.
Everything that is _not_ a success stays on the screen with the household it is about — the
overpayment question above and every refusal below — because nothing may be cleared while an answer
is owed (US-32.7).

**Key exception — more than was asked for.** `recordAttendance` re-derives the amount to pay from the
history rather than trusting the figure the screen showed, and refuses a larger payment with
`OverpaymentNotConfirmed` — **writing nothing**. The staff member is asked once and submits again
with the confirmation, which is how a mistyped 50,00 € is caught while it is still only a number in a
field. `correctAttendance` guards the same way against the amount that was asked for at that record's
own session, and both may only touch a record whose session **is still running**: a mistake found
after the afternoon has ended is put right by a compensating amount at the household's next hand-out,
which the balance absorbs by construction.

**Key exception — already served at this session.** `canRecord` refuses a second hand-out at the
same distribution session and nothing is written. If two requests race past that guard, the
`@@unique([customerId, sessionId])` index refuses the second, and the adapter turns Prisma's `P2002`
into `AlreadyServedInSession`. The guard is convenience; **the constraint is the rule**. It runs
**before** the eligibility check, because the counter verdict knows this session's hand-out too since
US-32: asked the other way round, a duplicate write would come back as an eligibility refusal and
the sentence a staff member reads would quietly change. So the two paths rank these facts in
**opposite orders** — the read puts `BLOCKED` above `ALREADY_SERVED`, the write puts
`AlreadyServedInSession` above the eligibility check — and both are right for the question they
answer: _may they collect_ versus _may this write happen_. `counterVerdict.ts` says the same from its
end.

**And before all of it, a session.** Both `lookupCustomer` and `recordAttendance` load the running
session first and throw `NoDistributionSessionRunning` when there is none: which groups are served
and what the household already collected are questions about an afternoon, not about the calendar
(US-34). The screen does not offer the lookup between afternoons, so this refusal answers a
hand-typed URL.

**Other exceptions.** An `ARCHIVED`, `BLOCKED` or `WRONG_GROUP` household is refused with
`NotClearToServe` — re-checked inside the use case, because the counter screen is not its only
caller. An expired certificate does **not** refuse: it serves, and offers to log a reminder.

## Scenario 2 — registering a customer

**Intention:** put a new household on the register, on a number the staff member picks and, where
they already carry a paper card, with that card's index (US-55).

```mermaid
sequenceDiagram
    actor Staff
    participant Page as /kunden/neu
    participant Propose as proposeRegistration
    participant Register as registerCustomer
    participant Domain as domain rules
    participant DB as SQLite

    Staff->>Page: opens the screen
    Page->>Propose: which numbers are free?
    Propose->>DB: taken numbers, highest card index per number,<br/>settings in force
    Propose-->>Page: free slots with their next card index, recommended group and its lowest, today
    Note over Page: a proposal, not a reservation

    Staff->>Register: submits — chosen number, card index, people, address, certificate
    Register->>Domain: assertFreeNumber, assertChoosableCardIndex, composition, suggestGroup,<br/>card counts at issue
    Register->>DB: ONE transaction — customer + members + certificate<br/>+ card at the chosen index + audit entry
    DB-->>Register: committed
    Register-->>Staff: registered, card number 12k1
```

**What it shows.** The free-number list is a _proposal_, never a reservation — nothing is held
between reading it and writing the row. The whole registration is one transaction, so a household
never exists without its first card or its audit entry. `registerCustomer` is also the only
registration path: re-registering an archived household and promoting from the waiting list both
route through it, because a second path would give the number allocation, the group balancing, the
first card and the audit entry two homes, and only one would be fixed the day a rule changed.

**Key exception — the number was taken while the form was open.** The partial unique index over
non-archived rows refuses the insert and the adapter raises `CustomerNumberTaken`. Since staff choose
the number themselves (US-24), this **is not retried** onto the next free slot: a number a person
chose has no substitute, so the refusal goes back to the screen with the pool re-read. When the rule
picked the number, a silent retry was defensible; now it is not.

## Scenario 3 — saving a settings change

**Intention:** DF raises the price per grown-up, and last March's distributions must still price
correctly.

```mermaid
sequenceDiagram
    actor Lead as DF's manager
    participant Action as saveSettings
    participant Update as updateSettings
    participant Factory as createSettings
    participant DB as SettingsVersion

    Lead->>Action: submits the form
    Action->>Action: Zod parse, euro text → whole cents
    Action->>Update: SettingsInput
    Update->>DB: countHoldingNumber() — quota check
    Update->>Factory: validate the whole set
    Factory-->>Update: an immutable version
    Update->>DB: APPEND, stamped recordedAt = clock.now()
    Update->>DB: append audit entry settings.updated
    Note over DB: nothing is overwritten
    Update-->>Lead: in force for the next customer

    participant Resolve as resolveSettingsAt
    Resolve->>DB: listVersions()
    Note over Resolve: a March hand-out resolves the<br/>greatest recordedAt ≤ that date
```

**What it shows.** Policy is versioned data, not constants, and a save takes effect immediately —
there is no staff-entered "effective from" date, because dating a change was a field to get wrong
rather than a requirement. Euro text becomes whole cents in the action, before anything leaves it.
Rows read back out of the database go through `createSettings` again, so a hand-edited file cannot
smuggle an invalid policy in.

**Key exception — the quota is lowered below the number of active households.** `updateSettings`
refuses with `QuotaBelowNumbersHeld` and nothing is appended; the screen names the current count.

**A note on races.** `recordedAt` is indexed and deliberately _not_ unique. Two saves in the same
millisecond are a concurrency accident, not a business error, and the later row wins by position.
Acceptable at this many users.

## Scenario 4 — a birthday moves a child to grown-up

**Intention:** show what happens on the day a child in a registered household turns 13.

```mermaid
flowchart LR
    day["The 13th birthday<br/><i>no request, no job, no write</i>"]
    comp["composition(members, today)<br/><i>counts one more grown-up</i>"]
    price["priceFor(...)<br/><i>price rises, cap still applies</i>"]
    stale["staleCardReason(card, household)<br/><i>AGE_13</i>"]
    list["/karten-neuausstellung<br/><i>the card appears on the list,<br/>and as a to-do on Start</i>"]
    reissue["reissueCard(STALE_COUNTS)<br/><i>new card, next index, audit entry</i>"]

    day --> comp --> price
    comp --> stale --> list --> reissue
```

**What it shows.** **Nothing runs.** No scheduled job, no trigger, no migration of stored counts —
the derivation simply starts answering differently, everywhere at once, because no count was ever
stored. This is the scenario that makes
[derive-don't-store](adr/007-derive-anything-computable-rather-than-storing-it.md) architecture
rather than style: with typed-in counts, this day requires a process that runs on a machine which is
switched off six days a week.

**What does _not_ move is the egg allowance.** Its rule counts heads of any age, so the household is
the same size the day after the birthday as the day before — the counts and the price move, the eggs
stay ([ADR-014](adr/014-store-the-egg-allowance-as-versioned-threshold-rows.md)).

The printed card is the one thing that _cannot_ update itself, which is exactly why
`grownUpsAtIssue` and `childrenAtIssue` are stored: without a snapshot of what the physical card
says, there is nothing to compare today's household against, and the reissue list could not exist.
Those columns are never updated in place — **the reissue is how the change is recorded.** The new
card lands on `/karten-drucken` unless DF tick „Karte ist bereits gedruckt" while issuing it
([ADR-022](adr/022-record-when-a-card-was-printed-on-the-card-row.md)). The card's
**group** needs no third column: it is the parity of the slot the card was printed under
([ADR-017](adr/017-the-customer-number-decides-the-group.md)), and a card therefore never falls stale
for its group.

**Key exception — the household never comes back.** The card stays on the reissue list indefinitely,
and that is correct: the list is a prompt for staff, not a queue the system drains. There is no
threshold and no automatic action, here or anywhere else.

**Cost.** The comparison has a rule over birthdates on one side, so it cannot be a `WHERE` clause.
The list reads the whole register — accepted at a few hundred rows, and documented rather than worked
around.

---

Previous: [5. Building block view](05-building-block-view.md) · Next: [7. Deployment view](07-deployment-view.md)
